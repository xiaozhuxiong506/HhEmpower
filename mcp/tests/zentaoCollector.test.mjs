import assert from "node:assert/strict";
import test from "node:test";
import { launchTestBrowser } from "./launchBrowser.mjs";
import { closeAllZentaoSessions } from "../src/zentaoSession.mjs";
import {
  collectAssignedZentaoWorkItems,
  collectAssignedZentaoTasks,
  extractPaginatedWorkItemLinks,
  extractPaginatedTaskLinks,
  extractWorkItemDetail,
  extractWorkItemLinks,
  extractTaskDetail,
  extractTaskLinks,
  findZentaoContentFrame,
  formatZentaoWorkItemAnalysisMarkdown,
  openAssignedWorkItemList,
  setZentaoPageSize
} from "../src/zentaoCollector.mjs";

test("sets the visible Zentao list page size to 2000", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const page = await browser.newPage();
  try {
    await page.setContent(`
      <select id="recPerPage">
        <option value="20">20</option>
        <option value="2000">2000</option>
      </select>
      <script>
        document.querySelector('#recPerPage').addEventListener('change', event => {
          document.body.dataset.selectedSize = event.target.value;
        });
      </script>
    `);

    assert.equal(await setZentaoPageSize(page, 2000), true);
    assert.equal(await page.locator("body").getAttribute("data-selected-size"), "2000");
  } finally {
    await browser.close();
  }
});

test("reads expanded and paginated history with author time and every comment", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const context = await browser.newContext();
  try {
    await context.route("http://detail.test/**", route => route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<main id="mainContent">
        <h1>TASK#321 采购单增加字段</h1>
        <div class="description">新增客户字段，原查询保持不变。</div>
        <section id="history" class="history-panel">
          <article class="history-item" data-action-id="1">
            <span class="author">张三</span><span data-time="2026-10-18 09:00:00"></span>
            <button aria-expanded="false" onclick="this.nextElementSibling.hidden=false;this.remove()">展开全文</button>
            <div class="comment" hidden>字段也需要显示在详情页。</div>
          </article>
          <button onclick="this.insertAdjacentHTML('beforebegin', '&lt;article class=&quot;history-item&quot; data-action-id=&quot;2&quot;&gt;&lt;span class=&quot;author&quot;&gt;李四&lt;/span&gt;&lt;time&gt;2026-10-19 10:00:00&lt;/time&gt;&lt;div class=&quot;comment&quot;&gt;更正：详情页暂不调整，只修改列表。&lt;/div&gt;&lt;/article&gt;');this.remove()">加载更多</button>
        </section>
      </main>`
    }));
    const item = await extractWorkItemDetail(context, {
      id: "321", kind: "task", title: "列表标题", url: "http://detail.test/task-view-321.html"
    });
    assert.equal(item.readStatus, "complete");
    assert.match(item.title, /采购单增加字段/);
    assert.deepEqual(item.history.map(({ author, time, text }) => ({ author, time, text })), [
      { author: "张三", time: "2026-10-18 09:00:00", text: "字段也需要显示在详情页。" },
      { author: "李四", time: "2026-10-19 10:00:00", text: "更正：详情页暂不调整，只修改列表。" }
    ]);
    assert.match(item.remarks, /字段也需要显示在详情页/);
    assert.match(item.remarks, /更正：详情页暂不调整/);
  } finally {
    await context.close();
    await browser.close();
  }
});

test("verifies detail identity and distinguishes empty history from unread history", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const context = await browser.newContext();
  try {
    await context.route("http://identity.test/**", route => {
      const name = new URL(route.request().url()).pathname;
      const history = name.includes("empty") ? '<section id="history">暂无备注</section>'
        : name.includes("stuck") ? '<section id="history"><button onclick="void 0">加载更多</button></section>'
          : name.includes("unrecognized") ? '<section id="history"><div class="unknown-layout">补充需求尚未提取</div></section>'
            : name.includes("hidden") ? '<section id="history"><div class="comment">已读备注</div><div class="comment" hidden>未展开的补充要求</div></section>'
              : name.includes("wrong-page") ? `<section id="history"><div class="comment">已核对的原工单备注</div><button onclick="document.querySelector('h1').textContent='TASK#41 其他任务';document.querySelector('.description').textContent='错误工单描述';this.parentElement.innerHTML='暂无备注'">下一页</button></section>` : "";
      const heading = name.includes("wrong-kind") ? "BUG#40" : name.includes("wrong-id") ? "TASK#41" : "TASK#40";
      return route.fulfill({ contentType: "text/html; charset=utf-8", body: `<main id="mainContent">
        <h1>${heading} 采购单调整</h1><div class="description">${name.includes("blank") ? "" : "暂无描述"}</div>${history}
      </main>` });
    });
    const read = suffix => extractWorkItemDetail(context, {
      id: "40", kind: "task", title: "采购单调整", url: `http://identity.test/${suffix}`
    });
    await assert.rejects(read("wrong-id"), /工单.*不匹配/);
    await assert.rejects(read("wrong-kind"), /工单.*不匹配/);
    const wrongPage = await read("wrong-page");
    assert.equal(wrongPage.readStatus, "partial");
    assert.deepEqual(wrongPage.history.map(entry => entry.text), ["已核对的原工单备注"]);
    assert.equal(wrongPage.description, "");
    assert.ok(wrongPage.readIssues.some(issue => /工单.*不匹配/.test(issue)));
    const empty = await read("empty");
    assert.equal(empty.readStatus, "complete");
    assert.equal(empty.description, "");
    assert.deepEqual(empty.history, []);
    const blank = await read("blank-empty");
    assert.equal(blank.readStatus, "partial");
    assert.ok(blank.readIssues.some(issue => /描述/.test(issue)));
    assert.equal((await read("missing")).readStatus, "partial");
    assert.equal((await read("unrecognized")).readStatus, "partial");
    assert.equal((await read("hidden")).readStatus, "partial");
    const stuck = await read("stuck");
    assert.equal(stuck.readStatus, "partial");
    assert.ok(stuck.readIssues.length > 0);
  } finally {
    await context.close();
    await browser.close();
  }
});

test("preserves history across page replacement and flags screenshot review", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const context = await browser.newContext();
  try {
    await context.route("http://history.test/**", route => route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<main id="mainContent"><h1>TASK#70 采购调整</h1><div class="description">保留查询功能</div>
        <section id="history"><div class="comment">第一条备注<img src="/evidence.png" alt="字段说明"></div>
          <div class="comment">第二条备注</div>
          <button aria-label="下一页" onclick="document.querySelector('#history').innerHTML='&lt;div class=&quot;comment&quot;&gt;第三条备注&lt;/div&gt;'"></button>
        </section></main>`
    }));
    const item = await extractWorkItemDetail(context, {
      id: "70", kind: "task", title: "采购调整", url: "http://history.test/task-view-70.html"
    });
    assert.deepEqual(item.history.map(entry => entry.text), ["第一条备注", "第二条备注", "第三条备注"]);
    assert.deepEqual(item.images, [{ url: "http://history.test/evidence.png", alt: "字段说明" }]);
    assert.equal(item.readStatus, "partial");
    assert.ok(item.readIssues.some(issue => issue.includes("截图")));

    await context.route("http://images.test/**", route => route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: `<main id="mainContent"><h1>BUG#71 采购字段错误</h1>
        <div class="bug-description">详见截图<img src="/description.png"></div>
        <div class="reproduce-steps">打开列表<img src="/steps.png"></div>
        <section id="history"><article class="history-item" data-action-id="88">
          <header>2026-10-19 09:00, 由 张三 添加备注。</header>
          <div class="comment"><img src="/note.png"></div>
        </article></section></main>`
    }));
    const bug = await extractWorkItemDetail(context, {
      id: "71", kind: "bug", title: "采购字段错误", url: "http://images.test/bug-view-71.html"
    });
    assert.equal(bug.images.length, 3);
    assert.equal(bug.readStatus, "partial");
    assert.deepEqual(bug.history[0], {
      id: "88", author: "张三", time: "2026-10-19 09:00", text: "",
      images: [{ url: "http://images.test/note.png", alt: "" }]
    });
  } finally {
    await context.close();
    await browser.close();
  }
});

async function createCollectorFixture({ failBugDetail = false, failTaskDetails = false, taskIds = [501] } = {}) {
  const browser = await launchTestBrowser({ headless: true });
  const playwrightContext = await browser.newContext();
  const startUrl = "http://collector.test/zentao/my.html";
  let contextFactoryCalls = 0;
  let contextCloseCalls = 0;
  let startPageRequests = 0;

  const pages = {
    "/zentao/my.html": () => {
      startPageRequests += 1;
      return `
        <html><body>
          <a href="/zentao/my-work-task-assignedTo.html">指派给我的任务</a>
          <a href="/zentao/my-work-bug-assignedTo.html">指派给我的 Bug</a>
        </body></html>
      `;
    },
    "/zentao/my-work-task-assignedTo.html": () => `
      <html><body>
        ${taskIds.map(id => `<a href="/zentao/task-view-${id}.html">采购订单增加审批详情</a>`).join("")}
      </body></html>
    `,
    "/zentao/my-work-bug-assignedTo.html": () => `
      <html><body>
        <a href="/zentao/bug-view-601.html">销售出货生成应收单报错</a>
      </body></html>
    `,
    "/zentao/task-view-501.html": () => `
      <html><head><title>TASK#501</title></head><body>
        <div id="mainContent">
          <h1>TASK#501</h1>
          <div class="article">增加采购订单审批详情</div>
        </div>
      </body></html>
    `,
    "/zentao/bug-view-601.html": () => `
      <html><head><title>BUG#601</title></head><body>
        <div id="mainContent">
          <h1>BUG#601</h1>
          <table>
            <tr><th>重现步骤</th><td>保存销售出货单</td></tr>
            <tr><th>描述</th><td>未生成应收单</td></tr>
          </table>
        </div>
      </body></html>
    `
  };

  await playwrightContext.route("http://collector.test/**", route => {
    const pathname = new URL(route.request().url()).pathname;
    if (failBugDetail && pathname === "/zentao/bug-view-601.html") {
      return route.abort("failed");
    }
    if (failTaskDetails && pathname.includes("task-view-")) return route.abort("failed");
    const render = pages[pathname];
    if (!render) return route.fulfill({ status: 404, body: "Not found" });
    return route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: render()
    });
  });

  const instrumentedContext = {
    pages: () => playwrightContext.pages(),
    newPage: (...args) => playwrightContext.newPage(...args),
    close: async () => {
      contextCloseCalls += 1;
      await playwrightContext.close();
    }
  };

  return {
    browser,
    playwrightContext,
    startUrl,
    contextFactory: async () => {
      contextFactoryCalls += 1;
      return instrumentedContext;
    },
    stats: () => ({ contextFactoryCalls, contextCloseCalls, startPageRequests })
  };
}

test("finds task links inside Zentao app iframe", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const page = await browser.newPage();

  try {
    await page.setContent(`
      <html>
        <body>
          <nav><a href="/zentao/my.html">地盘</a></nav>
          <iframe
            name="app-my"
            srcdoc="
              <div>指派给我 <a href='http://hallzd.internal.tsb.com/zentao/my-work-task-assignedTo.html'>28</a> 任务数</div>
              <a href='http://hallzd.internal.tsb.com/zentao/task-view-4661.html'>展厅综合设置-国家资料</a>
            "
          ></iframe>
        </body>
      </html>
    `);

    const frame = await findZentaoContentFrame(page);
    assert.equal(frame.name(), "app-my");

    const links = await extractTaskLinks(frame, 10);
    assert.deepEqual(links, [
      {
        id: "4661",
        title: "展厅综合设置-国家资料",
        url: "http://hallzd.internal.tsb.com/zentao/task-view-4661.html"
      }
    ]);
  } finally {
    await browser.close();
  }
});

test("opens the assigned Bug list from the Zentao work page", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const page = await browser.newPage();

  try {
    await page.route("http://example.test/zentao/my.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <html><body>
            <a href="/zentao/my-work-bug-assignedTo.html">指派给我的 Bug</a>
          </body></html>
        `
      });
    });
    await page.route("http://example.test/zentao/my-work-bug-assignedTo.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<html><body><a href="/zentao/bug-view-31.html">采购保存失败</a></body></html>`
      });
    });

    const startUrl = "http://example.test/zentao/my.html";
    await page.goto(startUrl);
    const scope = await openAssignedWorkItemList(page, startUrl, "bug");

    assert.equal(page.url(), "http://example.test/zentao/my-work-bug-assignedTo.html");
    assert.equal(scope.url(), "http://example.test/zentao/my-work-bug-assignedTo.html");
  } finally {
    await browser.close();
  }
});

test("extracts complete Zentao task rows from DTable state", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const page = await browser.newPage();

  try {
    await page.route("http://example.test/list.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: "<html><body><div id='table-my-work'></div></body></html>"
      });
    });
    await page.goto("http://example.test/list.html");
    await page.evaluate(() => {
      window.zui = {
        DTable: {
          query: () => ({
            $: {
              state: {
                data: [
                  {
                    id: "4641",
                    name: "展厅管理 / 产品出展-删除",
                    projectName: "HALLERP二期",
                    productName: "HALLERP1.0",
                    openedBy: "林彦林",
                    assignedTo: "黄河",
                    deadline: "2026-09-02",
                    status: "wait",
                    pri: "3",
                    severity: "2"
                  },
                  { id: "4640", name: "展厅管理 / 产品出展-通用按钮" }
                ]
              }
            }
          })
        }
      };
    });

    const links = await extractTaskLinks(page, 10);
    assert.deepEqual(links, [
      {
        id: "4641",
        title: "展厅管理 / 产品出展-删除",
        url: "http://example.test/zentao/task-view-4641.html",
        project: "HALLERP二期",
        product: "HALLERP1.0",
        creator: "林彦林",
        assignee: "黄河",
        deadline: "2026-09-02",
        status: "wait",
        priority: "3",
        severity: "2"
      },
      {
        id: "4640",
        title: "展厅管理 / 产品出展-通用按钮",
        url: "http://example.test/zentao/task-view-4640.html"
      }
    ]);
  } finally {
    await browser.close();
  }
});

test("merges DTable and DOM work item links without duplicates", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const page = await browser.newPage();

  try {
    await page.route("http://example.test/mixed-bugs.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <html><body>
            <div id="table-my-work"></div>
            <a href="/zentao/bug-view-71.html">重复的 DOM Bug</a>
            <a href="/zentao/bug-view-73.html">仅存在于 DOM 的 Bug</a>
            <script>
              window.zui = {DTable: {query: () => ({$: {state: {data: [
                {bugID: "71", title: "来自 DTable 的 Bug"}
              ]}}})}};
            </script>
          </body></html>
        `
      });
    });

    await page.goto("http://example.test/mixed-bugs.html");
    const links = await extractWorkItemLinks(page, "bug", 10);

    assert.deepEqual(links.map(link => [link.id, link.title]), [
      ["71", "来自 DTable 的 Bug"],
      ["73", "仅存在于 DOM 的 Bug"]
    ]);

    const limitedLinks = await extractWorkItemLinks(page, "bug", 1);
    assert.equal(limitedLinks.length, 1);
  } finally {
    await browser.close();
  }
});

test("follows Zentao task list pagination", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const page = await browser.newPage();

  try {
    await page.route("http://example.test/page1.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <html>
            <body>
              <div id="table-my-work"></div>
              <a class="pager-link" title="下一页" href="http://example.test/page2.html">下一页</a>
              <script>
                window.zui = {DTable: {query: () => ({$: {state: {data: [
                  {id: "1", name: "第一页任务"}
                ]}}})}};
              </script>
            </body>
          </html>
        `
      });
    });
    await page.route("http://example.test/page2.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <html>
            <body>
              <div id="table-my-work"></div>
              <script>
                window.zui = {DTable: {query: () => ({$: {state: {data: [
                  {id: "2", name: "第二页任务"}
                ]}}})}};
              </script>
            </body>
          </html>
        `
      });
    });

    await page.goto("http://example.test/page1.html");
    const result = await extractPaginatedTaskLinks(page, page, 10);
    assert.deepEqual(result.links.map(link => link.title), ["第一页任务", "第二页任务"]);
    assert.ok(result.links.every(link => !("kind" in link)));
    assert.equal(result.pagesVisited.length, 2);
  } finally {
    await browser.close();
  }
});

test("extracts task detail from Zentao execution iframe", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const context = await browser.newContext();

  try {
    await context.route("**/task-view-999.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <html>
            <body>
              <nav>执行</nav>
              <iframe
                name="app-execution"
                srcdoc="
                  <div id='mainContent'>
                    <div>999</div>
                    <div>任务描述</div>
                    <div class='article'>修复采购订单字段权限</div>
                    <div class='history-panel'>
                      <div class='comment'>备注：需要同步打印导出字段</div>
                    </div>
                  </div>
                "
              ></iframe>
            </body>
          </html>
        `
      });
    });

    const task = await extractTaskDetail(context, {
      id: "999",
      title: "采购订单-字段权限",
      url: "http://example.test/zentao/task-view-999.html"
    });

    assert.equal(task.title, "采购订单-字段权限");
    assert.equal(task.description, "修复采购订单字段权限");
    assert.equal(task.remarks, "需要同步打印导出字段");
  } finally {
    await context.close();
    await browser.close();
  }
});

test("ignores Zentao navigation and add-remark controls in empty task details", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const context = await browser.newContext();

  try {
    await context.route("**/task-view-1000.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <html>
            <body>
              <iframe
                name="app-execution"
                srcdoc="
                  <nav>需求 测试 文档 构建 动态 设置 更多</nav>
                  <div id='mainContent'>
                    <div>1000</div>
                    <div>任务描述</div>
                    <div class='article'>暂无描述</div>
                    <div class='history-panel'>
                      <button>添加备注</button>
                      <div>1 2026-06-25 15:13:41, 由 陈永康 创建。</div>
                    </div>
                  </div>
                "
              ></iframe>
            </body>
          </html>
        `
      });
    });

    const task = await extractTaskDetail(context, {
      id: "1000",
      title: "展厅管理 / 展厅综合设置-国家资料",
      url: "http://example.test/zentao/task-view-1000.html"
    });

    assert.equal(task.content, "");
    assert.equal(task.remarks, "");
    assert.equal(task.description, "");
  } finally {
    await context.close();
    await browser.close();
  }
});

test("extracts Zentao Bug rows from DTable state with Bug detail URLs", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const page = await browser.newPage();

  try {
    await page.route("http://example.test/bugs.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: "<html><body><div id='table-my-work'></div></body></html>"
      });
    });
    await page.goto("http://example.test/bugs.html");
    await page.evaluate(() => {
      window.zui = {
        DTable: {
          query: () => ({
            $: {
              state: {
                data: [
                  { bugID: "71", title: "采购订单保存时报错" },
                  { bugId: "72", name: "销售出货无法生成应收单" }
                ]
              }
            }
          })
        }
      };
    });

    const links = await extractWorkItemLinks(page, "bug", 10);
    assert.deepEqual(links, [
      {
        id: "71",
        kind: "bug",
        title: "采购订单保存时报错",
        url: "http://example.test/zentao/bug-view-71.html"
      },
      {
        id: "72",
        kind: "bug",
        title: "销售出货无法生成应收单",
        url: "http://example.test/zentao/bug-view-72.html"
      }
    ]);
  } finally {
    await browser.close();
  }
});

test("falls back to Zentao Bug DOM links", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const page = await browser.newPage();

  try {
    await page.setContent(`
      <a href="http://example.test/zentao/bug-view-81.html">采购订单审批页空白</a>
      <a href="http://example.test/zentao/task-view-82.html">不应收集的任务</a>
    `);

    const links = await extractWorkItemLinks(page, "bug", 10);
    assert.deepEqual(links, [{
      id: "81",
      kind: "bug",
      title: "采购订单审批页空白",
      url: "http://example.test/zentao/bug-view-81.html"
    }]);
  } finally {
    await browser.close();
  }
});

test("follows Zentao Bug pagination and preserves kind", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const page = await browser.newPage();

  try {
    await page.route("http://example.test/bug-page1.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <html><body>
            <div id="table-my-work"></div>
            <a title="下一页" href="http://example.test/bug-page2.html">下一页</a>
            <script>
              window.zui = {DTable: {query: () => ({$: {state: {data: [
                {bugID: "91", title: "第一页 Bug"}
              ]}}})}};
            </script>
          </body></html>
        `
      });
    });
    await page.route("http://example.test/bug-page2.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <html><body>
            <div id="table-my-work"></div>
            <script>
              window.zui = {DTable: {query: () => ({$: {state: {data: [
                {bugId: "92", name: "第二页 Bug"}
              ]}}})}};
            </script>
          </body></html>
        `
      });
    });

    await page.goto("http://example.test/bug-page1.html");
    const result = await extractPaginatedWorkItemLinks(page, page, "bug", 10);
    assert.deepEqual(result.links.map(link => [link.kind, link.title]), [
      ["bug", "第一页 Bug"],
      ["bug", "第二页 Bug"]
    ]);
    assert.equal(result.pagesVisited.length, 2);
  } finally {
    await browser.close();
  }
});

test("extracts and cleans Bug detail fields from the Zentao app iframe", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const context = await browser.newContext();

  try {
    await context.route("**/bug-view-88.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <html>
            <head><title>BUG#88</title></head>
            <body>
              <nav>地盘 产品 测试 文档</nav>
              <iframe
                name="app-bug"
                srcdoc="
                  <div id='mainContent'>
                    <h1>BUG#88</h1>
                    <table>
                      <tr><th>重现步骤</th><td><div class='steps'>打开采购订单并点击保存</div></td></tr>
                      <tr><th>描述</th><td><div class='description'>保存失败且页面没有错误提示</div></td></tr>
                      <tr><th>备注</th><td><div class='remarks'><button>添加备注</button><p>仅在审批开启时复现</p><p>暂无描述</p></div></td></tr>
                      <tr><th>所属项目</th><td>TSBERP二期</td></tr>
                      <tr><th>所属产品</th><td>TSBERP1.0</td></tr>
                      <tr><th>创建者</th><td>林彦林</td></tr>
                      <tr><th>指派给</th><td>黄河</td></tr>
                      <tr><th>截止日期</th><td>2026-09-02</td></tr>
                      <tr><th>状态</th><td>激活</td></tr>
                      <tr><th>优先级</th><td>3</td></tr>
                      <tr><th>严重程度</th><td>2</td></tr>
                    </table>
                  </div>
                "
              ></iframe>
            </body>
          </html>
        `
      });
    });

    const bug = await extractWorkItemDetail(context, {
      id: "88",
      kind: "bug",
      title: "采购订单保存失败",
      url: "http://example.test/zentao/bug-view-88.html"
    });

    const { history, images, readStatus, readIssues, ...facts } = bug;
    assert.deepEqual(facts, {
      id: "88",
      kind: "bug",
      url: "http://example.test/zentao/bug-view-88.html",
      title: "采购订单保存失败",
      content: "打开采购订单并点击保存",
      remarks: "仅在审批开启时复现",
      description: "保存失败且页面没有错误提示",
      project: "TSBERP二期",
      product: "TSBERP1.0",
      creator: "林彦林",
      assignee: "黄河",
      deadline: "2026-09-02",
      status: "激活",
      priority: "3",
      severity: "2"
    });
    assert.deepEqual(history, []);
    assert.deepEqual(images, []);
    assert.equal(readStatus, "partial");
    assert.ok(readIssues.includes("未定位到历史记录区域"));
    assert.ok(readIssues.includes("未读取到详情页完整标题"));
  } finally {
    await context.close();
    await browser.close();
  }
});

test("rejects Bug detail controls and navigation text as field values", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const context = await browser.newContext();

  try {
    await context.route("**/bug-view-89.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <html><body>
            <iframe
              name="app-bug"
              srcdoc="
                <nav>重现步骤 返回 描述 编辑 添加 保存 关闭</nav>
                <div id='mainContent'>
                  <h1>BUG#89</h1>
                  <div>重现步骤</div><button>返回</button>
                  <div>描述</div><button>编辑</button>
                  <div class='remarks'>
                    <button>添加</button><button>保存</button>
                    <a href='#'>关闭</a>
                  </div>
                </div>
              "
            ></iframe>
          </body></html>
        `
      });
    });

    const bug = await extractWorkItemDetail(context, {
      id: "89",
      kind: "bug",
      title: "采购订单按钮泄漏",
      url: "http://example.test/zentao/bug-view-89.html"
    });

    assert.equal(bug.content, "");
    assert.equal(bug.description, "");
    assert.equal(bug.remarks, "");
  } finally {
    await context.close();
    await browser.close();
  }
});

test("skips control-only Bug fields and preserves later scoped prose", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const context = await browser.newContext();

  try {
    await context.route("**/bug-view-90.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `
          <html><body><div id="mainContent">
            <h1>BUG#90</h1>
            <table>
              <tr><th>重现步骤</th><td><span>返回 保存</span></td></tr>
              <tr><th>描述</th><td><span>编辑 关闭</span></td></tr>
              <tr><th>备注</th><td><span>添加 保存</span></td></tr>
            </table>
            <div data-field="steps">打开采购订单后点击保存</div>
            <div class="description">保存失败且保留用户输入</div>
            <div class="comment">仅在审批开启时复现</div>
          </div></body></html>
        `
      });
    });

    const bug = await extractWorkItemDetail(context, {
      id: "90",
      kind: "bug",
      title: "采购保存失败",
      url: "http://example.test/zentao/bug-view-90.html"
    });

    assert.equal(bug.content, "打开采购订单后点击保存");
    assert.equal(bug.description, "保存失败且保留用户输入");
    assert.equal(bug.remarks, "仅在审批开启时复现");
  } finally {
    await context.close();
    await browser.close();
  }
});

test("task wrappers preserve their legacy object shape", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    await page.setContent(`<a href="http://example.test/zentao/task-view-101.html">采购任务</a>`);
    const [taskLink] = await extractTaskLinks(page, 10);
    assert.equal("kind" in taskLink, false);

    await context.route("**/task-view-101.html", route => {
      route.fulfill({
        contentType: "text/html; charset=utf-8",
        body: `<html><body><h1>TASK#101</h1><div class="article">任务描述</div></body></html>`
      });
    });
    const task = await extractTaskDetail(context, taskLink);
    assert.equal("kind" in task, false);
  } finally {
    await context.close();
    await browser.close();
  }
});

test("formats mixed task and Bug counts and labels", () => {
  const markdown = formatZentaoWorkItemAnalysisMarkdown({
    workItemCount: 2,
    taskCount: 1,
    bugCount: 1,
    groups: [{
      module: "采购模块",
      workItemCount: 2,
      workItems: [
        { id: "1", kind: "task", title: "采购订单增加审批详情" },
        { id: "2", kind: "bug", title: "采购订单保存时报错" }
      ]
    }],
    agentPlan: []
  });

  assert.match(markdown, /工作项数：2/);
  assert.match(markdown, /任务数：1/);
  assert.match(markdown, /Bug 数：1/);
  assert.match(markdown, /任务：采购订单增加审批详情/);
  assert.match(markdown, /Bug：采购订单保存时报错/);
});

test("collects task and Bug metadata through one context and closes it", async () => {
  const fixture = await createCollectorFixture();

  try {
    const result = await collectAssignedZentaoWorkItems({
      url: fixture.startUrl,
      maxTasks: 10,
      maxBugs: 10,
      pageSize: 100,
      keepBrowserOpen: false,
      contextFactory: fixture.contextFactory
    });

    assert.deepEqual(fixture.stats(), {
      contextFactoryCalls: 1,
      contextCloseCalls: 1,
      startPageRequests: 2
    });
    assert.equal(result.sourceUrl, fixture.startUrl);
    assert.equal(result.pageSizeRequested, 100);
    assert.equal(result.taskListUrl, "http://collector.test/zentao/my-work-task-assignedTo.html");
    assert.equal(result.bugListUrl, "http://collector.test/zentao/my-work-bug-assignedTo.html");
    assert.deepEqual(result.taskPagesVisited, [result.taskListUrl]);
    assert.deepEqual(result.bugPagesVisited, [result.bugListUrl]);
    assert.equal(result.taskLinksFound, 1);
    assert.equal(result.bugLinksFound, 1);
    assert.equal(result.taskCount, 1);
    assert.equal(result.bugCount, 1);
    assert.equal(result.workItemCount, 2);
    assert.deepEqual(result.collectionErrors, []);
  } finally {
    await fixture.browser.close();
  }
});

test("shares one collection across identical concurrent requests", async () => {
  const fixture = await createCollectorFixture();
  const options = {
    url: fixture.startUrl,
    maxTasks: 10,
    maxBugs: 10,
    pageSize: 100,
    keepBrowserOpen: true,
    sessionKey: "collector-single-flight",
    contextFactory: fixture.contextFactory
  };

  try {
    const [first, second] = await Promise.all([
      collectAssignedZentaoWorkItems(options),
      collectAssignedZentaoWorkItems(options)
    ]);

    assert.equal(fixture.stats().contextFactoryCalls, 1);
    assert.equal(fixture.stats().startPageRequests, 2);
    assert.deepEqual(first, second);
  } finally {
    await closeAllZentaoSessions();
    await fixture.playwrightContext.close().catch(() => {});
    await fixture.browser.close();
  }
});

test("legacy task collection delegates once and excludes Bug work items", async () => {
  const fixture = await createCollectorFixture();
  try {
    const result = await collectAssignedZentaoTasks({
      url: fixture.startUrl,
      maxTasks: 10,
      maxBugs: 10,
      pageSize: 100,
      keepBrowserOpen: false,
      sessionKey: "legacy-task-collection",
      contextFactory: fixture.contextFactory
    });

    assert.equal(fixture.stats().contextFactoryCalls, 1);
    assert.equal(result.taskCount, 1);
    assert.equal(result.taskLinksFound, 1);
    assert.equal(result.groups.flatMap(group => group.workItems).length, 1);
    assert.ok(result.groups.flatMap(group => group.workItems).every(item => item.kind === "task"));
    assert.match(result.markdown, /采购订单增加审批详情/);
    assert.doesNotMatch(result.markdown, /销售出货生成应收单报错/);
  } finally {
    await fixture.playwrightContext.close().catch(() => {});
    await fixture.browser.close();
  }
});

test("retains task results when Bug detail collection fails", async () => {
  const fixture = await createCollectorFixture({ failBugDetail: true });

  try {
    const result = await collectAssignedZentaoWorkItems({
      url: fixture.startUrl,
      maxTasks: 10,
      maxBugs: 10,
      keepBrowserOpen: true,
      contextFactory: fixture.contextFactory
    });

    assert.equal(result.taskCount, 1);
    assert.equal(result.bugCount, 1);
    assert.equal(result.workItemCount, 2);
    const failed = result.workItems.find(item => item.kind === "bug");
    assert.equal(failed.id, "601");
    assert.equal(failed.readStatus, "failed");
    assert.ok(failed.readIssues.length > 0);
    assert.equal(result.taskLinksFound, 1);
    assert.equal(result.bugLinksFound, 1);
    assert.ok(result.collectionErrors.some(error => error.kind === "bug"));
    assert.equal(fixture.stats().contextCloseCalls, 0);
  } finally {
    await fixture.playwrightContext.close().catch(() => {});
    await fixture.browser.close();
  }
});

test("retains every unread ID when consecutive detail failures stop the browser loop", async () => {
  const fixture = await createCollectorFixture({ failTaskDetails: true, taskIds: [501, 502, 503, 504, 505] });
  try {
    const result = await collectAssignedZentaoWorkItems({
      url: fixture.startUrl, maxTasks: 10, maxBugs: 10,
      keepBrowserOpen: false, sessionKey: "detail-failure-ids", contextFactory: fixture.contextFactory
    });
    const tasks = result.workItems.filter(item => item.kind === "task");
    assert.deepEqual(tasks.map(item => item.id), ["501", "502", "503", "504", "505"]);
    assert.ok(tasks.every(item => item.readStatus === "failed"));
    assert.ok(tasks[4].readIssues.includes("前序详情连续失败，本单未读取"));
    assert.equal(result.agentPlan.length, 0);
  } finally {
    await fixture.playwrightContext.close().catch(() => {});
    await fixture.browser.close();
  }
});

test("rejects unsupported generic work item kinds clearly", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const page = await browser.newPage();

  try {
    await assert.rejects(
      extractWorkItemLinks(page, "story", 10),
      /Unsupported Zentao work item kind: story/
    );
  } finally {
    await browser.close();
  }
});

test("recognizes modern Zentao #ID titles, action-log-only history, transient retry, and audit summary", async () => {
  const browser = await launchTestBrowser({ headless: true });
  const context = await browser.newContext();
  let flakyAttempts = 0;

  try {
    await context.route("http://modern.test/**", route => {
      const pathname = new URL(route.request().url()).pathname;
      if (pathname === "/zentao/bug-view-9413.html") {
        flakyAttempts += 1;
        if (flakyAttempts === 1) return route.abort("failed");
        return route.fulfill({
          contentType: "text/html; charset=utf-8",
          body: `<main id="mainContent">
            <h1>#9413 厂商列表图片展示异常</h1>
            <div class="bug-description">打开厂商管理列表后 LOGO 闪烁</div>
            <section id="history">
              <button>添加备注</button>
              <div>1 2026-11-27 10:00:00, 由 陈永康 创建。</div>
              <div>2 2026-11-27 10:05:00, 由 陈永康 指派给 xiaohe182。</div>
            </section>
          </main>`
        });
      }
      if (pathname === "/zentao/task-view-9414.html") {
        return route.fulfill({
          contentType: "text/html; charset=utf-8",
          body: `<html><body><form action="/zentao/user-login.html"><div>用户名 登录</div><input type="password"></form></body></html>`
        });
      }
      return route.fulfill({ status: 404, body: "Not found" });
    });

    const recovered = await extractWorkItemDetail(context, {
      id: "9413",
      kind: "bug",
      title: "厂商列表图片展示异常",
      url: "http://modern.test/zentao/bug-view-9413.html"
    });
    assert.equal(flakyAttempts, 2);
    assert.equal(recovered.readStatus, "complete");
    assert.equal(recovered.title, "厂商列表图片展示异常");
    assert.deepEqual(recovered.readIssues, []);

    await assert.rejects(
      extractWorkItemDetail(context, {
        id: "9414",
        kind: "task",
        title: "会话失效工单",
        url: "http://modern.test/zentao/task-view-9414.html"
      }),
      /会话已失效/
    );

    const markdown = formatZentaoWorkItemAnalysisMarkdown({
      workItemCount: 2,
      taskCount: 1,
      bugCount: 1,
      workItems: [
        { id: "9413", kind: "bug", scene: "禅道Bug", title: "厂商列表图片展示异常", readStatus: "complete", readIssues: [] },
        {
          id: "9415", kind: "task", scene: "禅道需求", title: "带截图需求",
          readStatus: "partial", readIssues: ["描述或备注包含截图，需查看图片内容"],
          images: [{ url: "http://modern.test/a.png", alt: "" }]
        }
      ],
      systemGroups: [{
        system: "新贸易系统",
        modules: [{
          projectType: "PC",
          module: "厂商管理",
          workItems: [
            { id: "9413", kind: "bug", scene: "禅道Bug", title: "厂商列表图片展示异常", readStatus: "complete", readIssues: [] },
            {
              id: "9415", kind: "task", scene: "禅道需求", title: "带截图需求",
              readStatus: "partial", readIssues: ["描述或备注包含截图，需查看图片内容"],
              images: [{ url: "http://modern.test/a.png", alt: "" }]
            }
          ]
        }]
      }],
      collectionStats: {
        durationMs: 1200,
        completeCount: 1,
        screenshotPendingCount: 1,
        partialCount: 0,
        failedCount: 0,
        failedIds: []
      }
    });
    assert.match(markdown, /## 采集对账/);
    assert.match(markdown, /完整 1 · 含截图待读图 1 · 部分读取 0 · 读取失败 0/);
    assert.match(markdown, /文本完整（含 1 张截图待视觉核验）/);
  } finally {
    await context.close();
    await browser.close();
  }
});
