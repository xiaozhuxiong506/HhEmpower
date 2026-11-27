import {
  analyzeZentaoTasks,
  analyzeZentaoWorkItems,
  normalizeTaskText
} from "./zentaoAnalyzer.mjs";
import { formatZentaoWorkItemAnalysisMarkdown } from "./zentaoReporter.mjs";
import { runZentaoSingleFlight } from "./zentaoSession.mjs";

export { formatZentaoWorkItemAnalysisMarkdown } from "./zentaoReporter.mjs";

const DEFAULT_ZENTAO_URL = "http://hallzd.internal.tsb.com/zentao/my.html";
const DEFAULT_MAX_TASKS = 2000;
const DEFAULT_LOGIN_WAIT_MS = 120000;
const DEFAULT_DETAIL_CONCURRENCY = 3;
const DEFAULT_DETAIL_RETRIES = 1;

class ZentaoSessionExpiredError extends Error {
  constructor(message = "禅道登录会话已失效，请在浏览器中重新登录后重试。") {
    super(message);
    this.name = "ZentaoSessionExpiredError";
  }
}

class ZentaoIdentityMismatchError extends Error {
  constructor(message) {
    super(message);
    this.name = "ZentaoIdentityMismatchError";
  }
}

const WORK_ITEM_CONFIG = Object.freeze({
  task: Object.freeze({
    kind: "task",
    listPath: "/zentao/my-work-task-assignedTo.html",
    fallbackListPaths: [
      "/zentao/my-work-task-assignedTo.html",
      "/zentao/my-task.html",
      "/zentao/my-task-assignedTo.html",
      "/zentao/task-browse.html"
    ],
    listHrefFragment: "my-work-task-assignedTo",
    viewPath: id => `/zentao/task-view-${id}.html`,
    hrefPattern: /task-(view|edit)|\/task\/view|taskID=|task-view/i,
    idPattern: /task-(?:view|edit)-(\d+)|taskID=(\d+)|\/task\/view\/(\d+)/i
  }),
  bug: Object.freeze({
    kind: "bug",
    listPath: "/zentao/my-work-bug-assignedTo.html",
    fallbackListPaths: [
      "/zentao/my-work-bug-assignedTo.html",
      "/zentao/my-bug.html",
      "/zentao/bug-browse.html"
    ],
    listHrefFragment: "my-work-bug-assignedTo",
    viewPath: id => `/zentao/bug-view-${id}.html`,
    hrefPattern: /bug-(view|edit)|\/bug\/view|bugID=|bug-view/i,
    idPattern: /bug-(?:view|edit)-(\d+)|bugID=(\d+)|\/bug\/view\/(\d+)/i
  })
});

function getWorkItemConfig(kind) {
  const config = WORK_ITEM_CONFIG[kind];
  if (!config) throw new Error(`Unsupported Zentao work item kind: ${kind}`);
  return config;
}

function stripKind(item) {
  const { kind: _kind, ...legacyItem } = item;
  return legacyItem;
}

function toAbsoluteUrl(baseUrl, href) {
  try {
    return new URL(href, baseUrl).toString();
  } catch {
    return href || "";
  }
}

// iframe 可能是 about:blank（无有效基准），此时回退到禅道默认域名，
// 避免把详情链接解析成相对 URL 导致 page.goto 报"相对 URL 导航错误"。
function resolveHttpBaseUrl(candidate, fallback = DEFAULT_ZENTAO_URL) {
  try {
    const parsed = new URL(candidate || "");
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    // fall through to fallback
  }
  return fallback;
}

// 禅道页面常驻喧喧长连接轮询，networkidle 会反复 5s 超时；改为等待有效 DOM 渲染就绪。
async function waitForPageReady(page) {
  await page.waitForLoadState("domcontentloaded").catch(() => {});
  await page
    .waitForFunction(
      () => Boolean(
        document.body &&
        (document.body.children.length > 0 || (document.body.innerText || "").trim().length > 0)
      ),
      { timeout: 1500 }
    )
    .catch(() => {});
}

async function waitForScopeReady(scope) {
  await scope.waitForLoadState?.("domcontentloaded").catch(() => {});
  await scope
    .waitForFunction?.(
      () => Boolean(
        document.body &&
        (document.body.children.length > 0 || (document.body.innerText || "").trim().length > 0)
      ),
      { timeout: 1500 }
    )
    .catch(() => {});
}

async function detectSessionExpired(page) {
  return page.evaluate(() => {
    const hasPassword = Boolean(document.querySelector("input[type='password']"));
    const hasLoginForm = Boolean(document.querySelector("form[action*='login'],#loginPanel,#login-form"));
    if (hasPassword && hasLoginForm) return true;
    const text = (document.body?.innerText || "").slice(0, 1200);
    return hasPassword && /登录|登陆|用户名|密码|login/i.test(text);
  }).catch(() => false);
}

export async function findZentaoContentFrame(page) {
  await waitForPageReady(page);

  const frames = page.frames();
  const scoredFrames = [];
  for (const frame of frames) {
    let text = "";
    try {
      text = await frame.locator("body").innerText({ timeout: 1000 });
    } catch {
      text = "";
    }

    let score = 0;
    if (frame === page.mainFrame()) score += 1;
    if (/^app-/i.test(frame.name())) score += 10;
    if (/指派给我|任务数|我的待处理|最新动态/.test(text)) score += 20;
    if (/xuanxuan|聊天|最近聊天/.test(frame.url()) || /最近聊天|请选择一个聊天/.test(text)) score -= 20;
    scoredFrames.push({ frame, score });
  }

  scoredFrames.sort((a, b) => b.score - a.score);
  return scoredFrames[0]?.frame || page.mainFrame();
}

async function waitForLoginIfNeeded(page, loginWaitMs = DEFAULT_LOGIN_WAIT_MS) {
  const isLoginPage = () => {
    const url = location.href || "";
    const hasPassword = Boolean(document.querySelector("input[type='password']"));
    const hasLoginForm = Boolean(document.querySelector("form[action*='login'],#loginPanel,#login-form"));
    return hasPassword || hasLoginForm || /user-login/i.test(url);
  };

  const looksLoggedOut = await page.evaluate(isLoginPage);
  if (!looksLoggedOut) return false;

  await page
    .waitForFunction(
      () => {
        const url = location.href || "";
        const hasPassword = Boolean(document.querySelector("input[type='password']"));
        const hasLoginForm = Boolean(document.querySelector("form[action*='login'],#loginPanel,#login-form"));
        return !hasPassword && !hasLoginForm && !/user-login/i.test(url);
      },
      { timeout: loginWaitMs }
    )
    .catch(() => {
      throw new Error("禅道需要登录：浏览器已打开，请登录后重新调用 MCP 工具。");
    });
  await waitForPageReady(page);
  return true;
}

async function clickFirstVisible(page, locators) {
  for (const locator of locators) {
    const count = await locator.count().catch(() => 0);
    for (let index = 0; index < Math.min(count, 5); index += 1) {
      const item = locator.nth(index);
      if (!(await item.isVisible().catch(() => false))) continue;
      await item.click({ timeout: 3000 }).catch(() => null);
      await waitForScopeReady(page);
      return true;
    }
  }
  return false;
}

async function openAssignedTaskListLegacy(page, startUrl) {
  await waitForPageReady(page);

  const clicked = await clickFirstVisible(page, [
    page.getByRole("link", { name: /指派给我|指派给我的任务|我的任务|待处理任务|任务数/ }),
    page.locator("a").filter({ hasText: /指派给我|指派给我的任务|我的任务|待处理任务/ }),
    page.locator("a[href*='my-task'],a[href*='task']").filter({ hasText: /任务|指派|待处理/ })
  ]);

  if (clicked) return;

  const fallbackUrls = [
    "/zentao/my-task.html",
    "/zentao/my-task-assignedTo.html",
    "/zentao/task-browse.html"
  ].map(item => toAbsoluteUrl(startUrl, item));

  for (const url of fallbackUrls) {
    await page.goto(url).catch(() => null);
    await waitForPageReady(page);
    const foundLinks = await countTaskLinks(page);
    if (foundLinks > 0) return;
  }
}

export async function openAssignedWorkItemList(page, startUrl, kind) {
  const config = getWorkItemConfig(kind);
  await waitForPageReady(page);
  const contentFrame = await findZentaoContentFrame(page);
  const assignedText = kind === "bug"
    ? /指派给我.*(?:Bug|缺陷)|(?:Bug|缺陷).*指派给我/i
    : /指派给我|指派给我的任务|我的任务|待处理任务|任务数/;

  const clicked = await clickFirstVisible(contentFrame, [
    contentFrame.locator(`a[href*='${config.listHrefFragment}']`),
    contentFrame.getByRole("link", { name: assignedText }),
    contentFrame.locator("a").filter({ hasText: assignedText })
  ]);

  if (clicked) {
    await waitForPageReady(page);
    return findZentaoContentFrame(page);
  }

  const fallbackUrls = config.fallbackListPaths.map(item => toAbsoluteUrl(startUrl, item));

  for (const url of fallbackUrls) {
    const response = await page.goto(url).catch(() => null);
    if (!response) continue;
    await waitForPageReady(page);
    const frame = await findZentaoContentFrame(page);
    const foundLinks = await countWorkItemLinks(frame, kind);
    if (url === toAbsoluteUrl(startUrl, config.listPath) || foundLinks > 0) return frame;
  }

  return contentFrame;
}

async function openAssignedTaskList(page, startUrl) {
  return openAssignedWorkItemList(page, startUrl, "task");
}

async function countWorkItemLinks(page, kind) {
  const config = getWorkItemConfig(kind);
  return page.evaluate(patternSource => {
    const pattern = new RegExp(patternSource, "i");
    return Array.from(document.querySelectorAll("a[href]")).filter(anchor =>
      pattern.test(anchor.href || "")
    ).length;
  }, config.hrefPattern.source);
}

async function countTaskLinks(page) {
  return countWorkItemLinks(page, "task");
}

export async function setZentaoPageSize(page, pageSize = DEFAULT_MAX_TASKS) {
  const changedSelect = await page.evaluate(size => {
    const selects = Array.from(document.querySelectorAll("select"));
    for (const select of selects) {
      const options = Array.from(select.options || []);
      let option = options.find(item => item.value === String(size) || item.textContent?.includes(String(size)));
      if (!option && /(每页|条|分页|recPerPage)/i.test(select.outerHTML)) {
        option = document.createElement("option");
        option.value = String(size);
        option.textContent = String(size);
        select.appendChild(option);
      }
      if (!option) continue;
      select.value = option.value;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      return true;
    }
    return false;
  }, pageSize);

  if (changedSelect) {
    await waitForScopeReady(page);
    return true;
  }

  const clickedPager = await clickFirstVisible(page, [
    page.locator("button,a,span").filter({ hasText: /每页|条\/页|20\/页|50\/页|100\/页|200\/页/ })
  ]);

  if (clickedPager) {
    const clickedSize = await clickFirstVisible(page, [
      page.locator("a,button,li,span").filter({ hasText: new RegExp(String(pageSize)) })
    ]);
    if (clickedSize) return true;
  }

  return false;
}

export async function extractWorkItemLinks(page, kind, maxItems = DEFAULT_MAX_TASKS, baseUrl = "") {
  const config = getWorkItemConfig(kind);
  const links = await page.evaluate(({ itemKind, limit, hrefPatternSource, idPatternSource }) => {
    const seen = new Set();
    const result = [];
    const hrefPattern = new RegExp(hrefPatternSource, "i");
    const idPattern = new RegExp(idPatternSource, "i");
    const normalize = value => String(value || "").replace(/\s+/g, " ").trim();
    const pushLink = (item) => {
      if (result.length >= limit) return true;
      const id = normalize(item.id);
      const title = normalize(item.title);
      const url = normalize(item.url);
      if (!title || (!url && !item.useViewPath)) return false;
      const key = id ? `${itemKind}:${id}` : `${itemKind}:${url.replace(/#.*$/, "")}`;
      if (seen.has(key)) return false;
      seen.add(key);
      const metadata = {};
      for (const field of [
        "project", "product", "creator", "assignee", "deadline", "status", "priority", "severity"
      ]) {
        const value = normalize(item[field]);
        if (value) metadata[field] = value;
      }
      result.push({
        id,
        kind: itemKind,
        title,
        url,
        useViewPath: Boolean(item.useViewPath),
        ...metadata
      });
      return result.length >= limit;
    };

    const dtableRows = [];
    try {
      const candidates = [
        "#table-my-work",
        ...Array.from(document.querySelectorAll("[id]"))
          .map(element => `#${CSS.escape(element.id)}`)
          .filter(selector => /table|task|bug|work/i.test(selector))
      ];
      for (const candidate of candidates) {
        const table = window.zui?.DTable?.query?.(candidate) ||
          window.zui?.DTable?.query?.(document.querySelector(candidate));
        const rows = table?.$?.state?.data || table?.options?.data || table?.$.state?.rows || [];
        if (Array.isArray(rows) && rows.length) dtableRows.push(...rows);
      }
    } catch {
      // Fall back to DOM links below.
    }

    for (const row of dtableRows) {
      const data = row?.data || row || {};
      const id = normalize(data.id || data.bugID || data.bugId || data.taskID || data.taskId);
      const title = normalize(data.name || data.title);
      if (!/^\d+$/.test(id) || !title) continue;
      if (pushLink({
        id,
        title,
        url: "",
        useViewPath: true,
        project: data.projectName || data.project,
        product: data.productName || data.product,
        creator: data.openedBy || data.createdBy || data.creator,
        assignee: data.assignedTo || data.assignee,
        deadline: data.deadline || data.end,
        status: data.statusName || data.status,
        priority: data.pri || data.priority,
        severity: data.severity
      })) break;
    }

    const anchors = Array.from(document.querySelectorAll("a[href]"));
    for (const anchor of anchors) {
      const href = anchor.href || "";
      const text = normalize(anchor.innerText || anchor.textContent);
      if (!text) continue;
      if (!hrefPattern.test(href)) continue;
      const idMatch = href.match(idPattern);
      if (pushLink({
        id: idMatch ? idMatch.slice(1).find(Boolean) || "" : "",
        title: text,
        url: href
      })) break;
    }

    return result;
  }, {
    itemKind: kind,
    limit: maxItems,
    hrefPatternSource: config.hrefPattern.source,
    idPatternSource: config.idPattern.source
  });

  // 基准优先取页面自身的合法 http(s) URL；非法（如 about:blank）时回退默认域名。
  const base = resolveHttpBaseUrl(baseUrl || page.url());
  return links.map(item => {
    const { useViewPath, ...link } = item;
    return {
      ...link,
      url: toAbsoluteUrl(base, useViewPath ? config.viewPath(item.id) : item.url)
    };
  });
}

export async function extractTaskLinks(page, maxTasks = DEFAULT_MAX_TASKS) {
  const links = await extractWorkItemLinks(page, "task", maxTasks);
  return links.map(stripKind);
}

async function findNextWorkItemListPageUrl(page) {
  return page.evaluate(() => {
    const links = Array.from(document.querySelectorAll("a[href]"));
    const next = links.find(anchor => {
      const title = anchor.getAttribute("title") || "";
      const label = `${title} ${anchor.getAttribute("aria-label") || ""} ${anchor.textContent || ""}`;
      const disabledContainer = anchor.closest(".disabled,[aria-disabled='true']");
      const style = window.getComputedStyle(anchor);
      const visible = style.display !== "none" && style.visibility !== "hidden" &&
        Boolean(anchor.offsetWidth || anchor.offsetHeight || anchor.getClientRects().length);
      return label.includes("下一页") && visible && !disabledContainer &&
        !anchor.hasAttribute("disabled");
    });
    return next?.href || "";
  });
}

export async function extractPaginatedWorkItemLinks(
  page,
  initialScope,
  kind,
  maxItems = DEFAULT_MAX_TASKS
) {
  getWorkItemConfig(kind);
  const links = [];
  const seen = new Set();
  const pagesVisited = [];
  const baseUrl = page.url();
  let scope = initialScope;

  for (let pageIndex = 0; pageIndex < 50 && links.length < maxItems; pageIndex += 1) {
    pagesVisited.push(scope.url());
    const pageLinks = await extractWorkItemLinks(scope, kind, maxItems, baseUrl);
    for (const link of pageLinks) {
      const key = link.id ? `${kind}:${link.id}` : `${kind}:${link.url.replace(/#.*$/, "")}`;
      if (seen.has(key)) continue;
      seen.add(key);
      links.push(link);
      if (links.length >= maxItems) break;
    }
    if (links.length >= maxItems) break;

    const nextUrl = await findNextWorkItemListPageUrl(scope).catch(() => "");
    if (!nextUrl || pagesVisited.includes(nextUrl)) break;

    const response = await page.goto(nextUrl, { waitUntil: "domcontentloaded" }).catch(() => null);
    if (!response) break;
    await waitForPageReady(page);
    scope = await findZentaoContentFrame(page);
  }

  return { links, pagesVisited };
}

export async function extractPaginatedTaskLinks(page, initialScope, maxTasks = DEFAULT_MAX_TASKS) {
  const result = await extractPaginatedWorkItemLinks(page, initialScope, "task", maxTasks);
  return {
    ...result,
    links: result.links.map(stripKind)
  };
}

function extractLabelValueFromText(text, labels) {
  if (!text) return "";
  const lines = text.split(/\n+/).map(line => line.trim()).filter(Boolean);
  for (const label of labels) {
    for (let index = 0; index < lines.length; index += 1) {
      const line = lines[index];
      if (!line.includes(label)) continue;
      const inline = line.replace(label, "").replace(/^[:：\s-]+/, "").trim();
      if (inline && inline !== label) return inline;
      return lines[index + 1] || "";
    }
  }
  return "";
}

const DETAIL_CONTROL_LABELS = new Set([
  "返回",
  "编辑",
  "添加",
  "添加备注",
  "保存",
  "关闭",
  "取消",
  "删除",
  "提交",
  "确认",
  "确定",
  "更多",
  "重现步骤",
  "复现步骤",
  "步骤",
  "描述",
  "Bug描述",
  "问题描述",
  "任务描述",
  "需求描述",
  "备注",
  "备注信息",
  "说明",
  "内容",
  "Bug内容",
  "任务内容"
]);

function normalizeDetailCandidate(value) {
  const text = normalizeTaskText(value);
  if (/^(暂无描述|无描述|添加备注)$/i.test(text)) return "";
  const tokens = text.split(/[\s/|,，、]+/).filter(Boolean);
  if (tokens.length && tokens.every(token => DETAIL_CONTROL_LABELS.has(token))) return "";
  return text;
}

function normalizeRemarkCandidate(value) {
  return normalizeDetailCandidate(String(value || "").replace(/^备注[:：]?\s*/, ""));
}

function firstNormalizedDetailCandidate(candidates) {
  for (const candidate of candidates) {
    const normalized = normalizeDetailCandidate(candidate);
    if (normalized) return normalized;
  }
  return "";
}

async function verifyWorkItemIdentity(frame, workItemLink, pageUrl = "") {
  const config = getWorkItemConfig(workItemLink.kind);
  const identity = await frame.evaluate(expectedId => {
    const header = document.querySelector("#mainContent h1,.heading h1,.main-title,.task-title,.bug-title,h1");
    const rootText = (
      document.querySelector("#mainContent,.main-content,.detail-view,.detail-container,main") || document.body
    )?.innerText?.slice(0, 800) || "";
    const idTokenPattern = new RegExp(`(?:^|[^\\d#])#?${expectedId}(?:$|[^\\d])`);
    return {
      texts: [header?.innerText, document.title].filter(Boolean),
      hasIdToken: Boolean(expectedId) && idTokenPattern.test(`${header?.innerText || ""} ${rootText}`)
    };
  }, String(workItemLink.id || ""));

  const identities = identity.texts
    .map(text => text.match(/^\s*(TASK|BUG|任务|缺陷)\s*#?\s*(\d+)/i))
    .filter(Boolean);
  for (const match of identities) {
    const kind = /^(task|任务)$/i.test(match[1]) ? "task" : "bug";
    if (kind !== workItemLink.kind || match[2] !== String(workItemLink.id)) {
      throw new ZentaoIdentityMismatchError(
        `工单类型或编号不匹配：预期 ${workItemLink.kind}#${workItemLink.id}，实际 ${kind}#${match[2]}`
      );
    }
  }
  if (identities.length > 0) return true;

  // 兼容新版禅道无 TASK#/BUG# 前缀的详情标题：以实际导航 URL 的类型与编号配合页面编号核验。
  const candidateUrls = [frame.url?.() || "", pageUrl].filter(Boolean);
  for (const url of candidateUrls) {
    const urlMatch = url.match(config.idPattern);
    const matchedId = urlMatch ? urlMatch.slice(1).find(Boolean) : "";
    if (matchedId && matchedId === String(workItemLink.id) && identity.hasIdToken) {
      return true;
    }
  }
  return false;
}

/** 逐页读取历史备注，只操作历史区的展开和翻页控件。 */
async function readWorkItemHistory(frame, workItemLink, pageUrl = "") {
  const selector = "#history,.history-panel,#actionbox,#historyList,[data-history]";
  const history = new Map();
  const images = new Map();
  const readIssues = [];
  const seenPages = new Set();
  const deadline = Date.now() + 30000;
  for (let pageIndex = 0; pageIndex < 50; pageIndex += 1) {
    try {
      if (!await verifyWorkItemIdentity(frame, workItemLink, pageUrl)
        && !readIssues.includes("未能从详情页核对工单类型和编号")) {
        readIssues.push("未能从详情页核对工单类型和编号");
      }
    } catch (error) {
      if (pageIndex === 0) throw error;
      readIssues.push(error instanceof Error ? error.message : String(error));
      break;
    }
    let snapshot;
    try {
      snapshot = await frame.evaluate(selector => {
        const root = document.querySelector(selector);
        if (!root) return null;
        const noteSelector = ".comment,.history-panel-comment,[data-comment]";
        const notes = root.querySelectorAll(noteSelector);
        const allComments = Array.from(notes.length ? notes : root.querySelectorAll(".remark,.remarks"));
        const comments = allComments.filter(element => element.getClientRects().length && !root.contains(element.parentElement.closest(noteSelector)));
        const records = comments.map((element, index) => {
          const entry = element.closest("[data-action-id],.history-item,.history-entry,.action-item,li") || element.parentElement;
          const clone = element.cloneNode(true);
          clone.querySelectorAll("button,input,textarea,select,script,style,[role='button'],.btn,.actions").forEach(control => control.remove());
          clone.querySelectorAll("br").forEach(line => line.replaceWith("\n"));
          clone.querySelectorAll("p,li,pre").forEach(block => block.append("\n"));
          const text = (clone.textContent || "").trim().replace(/^备注[:：]?\s*/, "");
          const time = entry.querySelector("time,.date,.time,[data-time]");
          const author = entry.querySelector(".author,.user,.actor,[data-author]");
          const header = entry.cloneNode(true);
          header.querySelectorAll(".comment,.history-panel-comment,[data-comment],.remark,.remarks,button,input,textarea").forEach(node => node.remove());
          const headerText = entry === root ? "" : header.textContent;
          const images = Array.from(element.querySelectorAll("img")).map(image => ({ url: image.src, alt: image.alt || "" }));
          return {
            id: entry.getAttribute("data-action-id") || element.id || (entry === root ? "" : entry.id) || "",
            author: (author?.getAttribute("data-author") || author?.textContent
              || headerText.match(/由\s*(.+?)\s*(?:添加备注|备注|编辑|修改|创建|更新)/)?.[1] || "").trim(),
            time: (time?.getAttribute("datetime") || time?.getAttribute("data-time") || time?.textContent
              || headerText.match(/\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2})?/)?.[0] || "").trim(),
            text,
            ...(images.length ? { images } : {}),
            position: index
          };
        }).filter(record => record.images?.length || record.text && !/^(添加备注|暂无备注|无备注|暂无描述|无描述)$/.test(record.text));
        const currentPage = root.querySelector("[aria-current='page'],.pager .active,.pagination .active");
        const emptyState = root.cloneNode(true);
        emptyState.querySelectorAll("button,a,[role='button'],input,textarea").forEach(control => control.remove());
        const plainHistoryText = (emptyState.textContent || "").trim();
        // 禅道仅有创建/指派/编辑等操作流水而无文字备注时，属于已读完整的正常状态。
        const hasActionLogs = /\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(?::\d{2})?[\s,，]*由\s*\S+/.test(plainHistoryText);

        // 单次 DOM 扫描定位首个可点击的展开/翻页控件，替代逐元素 IPC 轮询。
        root.querySelectorAll("[data-t-zentao-next-ctrl]").forEach(node => node.removeAttribute("data-t-zentao-next-ctrl"));
        const controlPattern = /^(展开|展开全文|展开全部|展开全部历史|显示全部|查看全部|加载更多|更多历史|加载历史|更多|下一页|下页)$/;
        let hasNextControl = false;
        for (const candidate of Array.from(root.querySelectorAll("button,a,[role='button'],summary"))) {
          const label = (candidate.innerText || candidate.textContent || "").trim()
            || candidate.getAttribute("aria-label")
            || candidate.getAttribute("title")
            || "";
          if (!controlPattern.test(label) && candidate.getAttribute("rel") !== "next") continue;
          if (candidate.getAttribute("aria-expanded") === "true") continue;
          if (candidate.tagName === "SUMMARY" && candidate.parentElement?.open) continue;
          if (candidate.hasAttribute("disabled") || candidate.getAttribute("aria-disabled") === "true") continue;
          if (/(?:^|\s)disabled(?:\s|$)/.test(candidate.getAttribute("class") || "")) continue;
          const style = window.getComputedStyle(candidate);
          const visible = style.display !== "none" && style.visibility !== "hidden"
            && Boolean(candidate.offsetWidth || candidate.offsetHeight || candidate.getClientRects().length);
          if (!visible) continue;
          candidate.setAttribute("data-t-zentao-next-ctrl", "1");
          hasNextControl = true;
          break;
        }

        return {
          records, markup: root.innerHTML, text: root.innerText || "", page: currentPage?.textContent || "",
          empty: /^(暂无备注|无备注|暂无历史记录|无历史记录|暂无数据)$/.test(plainHistoryText) || hasActionLogs,
          hiddenComments: allComments.some(element => !element.getClientRects().length && element.textContent.trim()),
          images: Array.from(root.querySelectorAll("img")).map(image => ({ url: image.src, alt: image.alt || "" })),
          busy: root.getAttribute("aria-busy") === "true",
          hasNextControl
        };
      }, selector);
    } catch {
      readIssues.push("历史记录读取失败，已保留读取到的备注");
      break;
    }
    if (!snapshot) {
      readIssues.push("未定位到历史记录区域");
      break;
    }
    for (const record of snapshot.records) {
      const { position, ...entry } = record;
      const key = entry.id || JSON.stringify([snapshot.page, position, entry.author, entry.time, entry.text]);
      history.set(key, entry);
    }
    for (const image of snapshot.images) images.set(image.url, image);
    if (!snapshot.hasNextControl) {
      if (snapshot.hiddenComments) readIssues.push("历史记录仍有未展开的备注");
      if (snapshot.busy || !snapshot.records.length && !snapshot.empty) {
        readIssues.push("历史记录尚未显示可识别的完整内容或空记录提示");
      }
      return { history: [...history.values()], images: [...images.values()], readIssues };
    }
    if (Date.now() > deadline || seenPages.has(snapshot.markup)) {
      readIssues.push("历史记录未完整加载或翻页重复");
      break;
    }
    seenPages.add(snapshot.markup);
    try {
      const control = frame.locator('[data-t-zentao-next-ctrl="1"]').first();
      await control.click({ timeout: 3000 });
      await frame.waitForFunction(({ selector, previous }) => {
        const root = document.querySelector(selector);
        return root && root.innerHTML !== previous;
      }, { selector, previous: snapshot.markup }, { timeout: 3000 });
    } catch {
      readIssues.push("历史记录展开或翻页未完成");
      break;
    }
  }
  if (!readIssues.length) readIssues.push("历史记录达到本次读取上限");
  return { history: [...history.values()], images: [...images.values()], readIssues };
}

async function extractWorkItemDetailOnPage(page, workItemLink) {
  const config = getWorkItemConfig(workItemLink?.kind);
  const targetUrl = toAbsoluteUrl(DEFAULT_ZENTAO_URL, workItemLink.url);
  await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 20000 });
  const detailFrame = await findZentaoContentFrame(page);
  if (await detectSessionExpired(page)) {
    throw new ZentaoSessionExpiredError();
  }
  const navigatedUrl = page.url();
  await verifyWorkItemIdentity(detailFrame, workItemLink, navigatedUrl);

    const detail = await detailFrame.evaluate(() => {
      const ignoredText = /^(返回|编辑|添加|添加备注|保存|关闭|取消|删除|提交|确认|确定|更多|暂无备注|无备注|暂无描述|无描述)$/i;
      const detailRoot = document.querySelector(
        "#mainContent,.main-content,.detail-view,.detail-container,main,.article"
      ) || document.body;
      const visibleText = (element) => {
        if (!element) return "";
        const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
        const parts = [];
        let node = walker.nextNode();
        while (node) {
          const parent = node.parentElement;
          const ignoredControl = parent?.closest(
            "button,input,textarea,select,[role='button'],.btn,.toolbar,.actions,.add-remark,.add-comment"
          );
          const text = String(node.textContent || "").replace(/\s+/g, " ").trim();
          if (!ignoredControl && text && !ignoredText.test(text)) parts.push(text);
          node = walker.nextNode();
        }
        return parts.join(" ").replace(/\s+/g, " ").trim();
      };
      const firstText = (selectors) => {
        for (const selector of selectors) {
          const element = detailRoot.querySelector(selector);
          const text = visibleText(element);
          if (text) return text;
        }
        return "";
      };
      const detailText = detailRoot.innerText || "";
      const articleSelectors = [".article", ".detail-content", ".desc"];
      const descriptionSelectors = [
        ".description",
        ".bug-description",
        ".task-description",
        "[data-field='description']"
      ];
      const contentSelectors = [
        ".steps",
        ".reproduce-steps",
        ".bug-steps",
        ".content",
        "[data-field='steps']",
        "[data-field='content']"
      ];
      const commentSelectors = [
        ".comment",
        ".history-panel .comment",
        ".history-panel-comment",
        ".remark",
        ".remarks"
      ];
      const articleText = firstText(articleSelectors);
      const descriptionText = firstText(descriptionSelectors);
      const contentText = firstText(contentSelectors);
      const commentText = firstText(commentSelectors);
      const tablePairs = {};
      for (const row of Array.from(detailRoot.querySelectorAll("tr"))) {
        const cells = Array.from(row.children).map(cell => visibleText(cell)).filter(Boolean);
        if (cells.length >= 2 && cells[0].length <= 20) tablePairs[cells[0].replace(/[:：]$/, "")] = cells.slice(1).join(" ");
      }
      for (const item of Array.from(detailRoot.querySelectorAll("dt"))) {
        const key = visibleText(item).replace(/[:：]$/, "");
        const value = visibleText(item.nextElementSibling);
        if (key && value) tablePairs[key] = value;
      }

      return {
        title: firstText([
          "#mainContent h1",
          ".heading h1",
          ".main-title",
          ".task-title",
          ".bug-title",
          "h1"
        ]) || document.title,
        articleText,
        descriptionText,
        contentText,
        commentText,
        detailText,
        tablePairs,
        descriptionEmpty: Array.from(detailRoot.querySelectorAll([...descriptionSelectors, ...articleSelectors].join(",")))
          .some(element => /^(暂无描述|无描述)$/.test(element.textContent.trim()))
          || /(?:任务描述|需求描述|Bug描述|问题描述|描述)\s*[:：]?\s*(暂无描述|无描述)(?:\s|$)/.test(detailText),
        images: Array.from(detailRoot.querySelectorAll([...descriptionSelectors, ...articleSelectors, ...contentSelectors, ...commentSelectors]
          .map(selector => `${selector} img`).join(",")))
          .map(image => ({ url: image.src, alt: image.alt || "" }))
      };
    });

    const reading = await readWorkItemHistory(detailFrame, workItemLink, navigatedUrl);

    const pairs = detail.tablePairs || {};
    const detailText = detail.detailText || "";
    const descriptionLabels = config.kind === "bug"
      ? ["Bug描述", "问题描述", "描述"]
      : ["任务描述", "需求描述", "描述"];
    const contentLabels = config.kind === "bug"
      ? ["重现步骤", "复现步骤", "步骤", "Bug内容", "内容"]
      : ["任务内容", "内容"];
    const titleLabels = config.kind === "bug"
      ? ["Bug标题", "标题"]
      : ["任务名称", "任务标题", "标题"];
    const description = firstNormalizedDetailCandidate([
      ...descriptionLabels.map(label => pairs[label]),
      detail.descriptionText,
      detail.articleText,
      extractLabelValueFromText(detailText, descriptionLabels)
    ]);
    const mainRemark =
      normalizeRemarkCandidate(pairs["备注"]) ||
      normalizeRemarkCandidate(pairs["备注信息"]) ||
      normalizeRemarkCandidate(pairs["说明"]) ||
      normalizeRemarkCandidate(detail.commentText);
    const remarks = [...new Set([mainRemark, ...reading.history.map(entry => entry.text)].filter(Boolean))].join("\n");
    const content = firstNormalizedDetailCandidate([
      ...contentLabels.map(label => pairs[label]),
      detail.contentText,
      extractLabelValueFromText(detailText, contentLabels)
    ]);

    const detailTitle = normalizeTaskText(
      titleLabels.map(label => pairs[label]).find(Boolean) || detail.title
    );
    const browserTitlePattern = new RegExp(`^(?:${config.kind.toUpperCase()}\\s*)?#?\\d+\\s*`, "i");
    const pageTitle = detailTitle.replace(browserTitlePattern, "").trim();
    const title = pageTitle || normalizeTaskText(workItemLink.title);
    if (!pageTitle) {
      reading.readIssues.push("未读取到详情页完整标题");
    }
    if (!description && !content && !detail.descriptionEmpty) reading.readIssues.push("未定位到任务描述或明确的空描述");
    const images = [...new Map([...reading.images, ...detail.images].map(image => [image.url, image])).values()];
    if (images.length) reading.readIssues.push("描述或备注包含截图，需查看图片内容");

    const metadataLabels = {
      project: ["所属项目", "项目"],
      product: ["所属产品", "产品"],
      creator: ["创建者", "由谁创建"],
      assignee: ["指派给", "当前处理人"],
      deadline: ["截止日期", "截止"],
      status: ["状态"],
      priority: ["优先级"],
      severity: ["严重程度"]
    };
    const metadata = {};
    for (const [field, labels] of Object.entries(metadataLabels)) {
      const value = normalizeTaskText(
        labels.map(label => pairs[label]).find(Boolean) || workItemLink[field]
      );
      if (value) metadata[field] = value;
    }

    return {
      id: workItemLink.id,
      kind: config.kind,
      url: workItemLink.url,
      title,
      content,
      remarks,
      description,
      history: reading.history,
      images,
      readStatus: reading.readIssues.length ? "partial" : "complete",
      readIssues: reading.readIssues,
      ...metadata
    };
}

export async function extractWorkItemDetail(context, workItemLink, options = {}) {
  getWorkItemConfig(workItemLink?.kind);
  const ownedPage = !options.page;
  const page = options.page || await context.newPage();
  const maxRetries = Math.max(0, Number(options.retries ?? DEFAULT_DETAIL_RETRIES));
  try {
    let lastError;
    for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
      try {
        return await extractWorkItemDetailOnPage(page, workItemLink);
      } catch (error) {
        if (error instanceof ZentaoIdentityMismatchError || error instanceof ZentaoSessionExpiredError) {
          throw error;
        }
        lastError = error;
        if (attempt < maxRetries) {
          await new Promise(resolve => setTimeout(resolve, 200));
        }
      }
    }
    throw lastError;
  } finally {
    if (ownedPage) {
      await page.close().catch(() => {});
    }
  }
}

export async function extractTaskDetail(context, taskLink) {
  const detail = await extractWorkItemDetail(context, { ...taskLink, kind: "task" });
  return stripKind(detail);
}

export function formatZentaoAnalysisMarkdown(result) {
  const lines = [
    `# 禅道指派给我任务分析`,
    "",
    `- 任务数：${result.taskCount}`,
    `- 分组数：${result.groups.length}`,
    ""
  ];

  for (const group of result.groups) {
    lines.push(`## ${group.system} · ${group.projectType} · ${group.module}（${group.taskCount}）`);
    for (const task of group.tasks) {
      lines.push(`- ${task.title}${task.id ? `（#${task.id}）` : ""}`);
      if (task.url) lines.push(`  - 链接：${task.url}`);
      if (task.content) lines.push(`  - 内容：${task.content}`);
      if (task.remarks) lines.push(`  - 备注：${task.remarks}`);
      if (task.description) lines.push(`  - 任务描述：${task.description}`);
      if (task.readStatus) lines.push(`  - 读取状态：${task.readStatus}`);
      for (const issue of task.readIssues || []) lines.push(`  - 读取问题：${issue}`);
      for (const entry of task.history || []) {
        lines.push(`  - 历史备注：${entry.time || "时间未显示"} · ${entry.author || "作者未显示"} · ${entry.text}`);
      }
      for (const image of task.images || []) lines.push(`  - 截图链接：${image.url}`);
    }
    lines.push("");
  }

  lines.push("## 多 Agent 执行包");
  for (const item of result.agentPlan) {
    lines.push(`- ${item.agentName}：${item.taskCount} 个任务`);
  }

  return lines.join("\n").trim();
}

async function collectDetailsWithPool(context, kind, detailLinks, options) {
  const {
    includeRawText,
    detailConcurrency = DEFAULT_DETAIL_CONCURRENCY,
    detailRetries = DEFAULT_DETAIL_RETRIES
  } = options;
  if (!detailLinks.length) return { workItems: [], errors: [], sessionExpired: false };

  const workerCount = Math.max(1, Math.min(Number(detailConcurrency) || DEFAULT_DETAIL_CONCURRENCY, detailLinks.length));
  const results = new Array(detailLinks.length);
  const errors = [];
  const poolPages = [];
  let consecutiveFailures = 0;
  let circuitBroken = false;
  let sessionExpiredError = null;

  try {
    for (let i = 0; i < workerCount; i += 1) {
      poolPages.push(await context.newPage());
    }

    // 按固定并发波次复用标签页抓取，兼顾吞吐与确定性熔断，避免并发竞态漏拦截。
    for (let offset = 0; offset < detailLinks.length; offset += workerCount) {
      if (circuitBroken || sessionExpiredError) break;
      const batch = detailLinks.slice(offset, offset + workerCount);
      const outcomes = await Promise.all(
        batch.map(async (link, slot) => {
          try {
            const workItem = await extractWorkItemDetail(context, link, {
              page: poolPages[slot],
              retries: detailRetries
            });
            if (!includeRawText) delete workItem.rawText;
            return { ok: true, link, workItem };
          } catch (error) {
            return { ok: false, link, error };
          }
        })
      );

      for (let slot = 0; slot < outcomes.length; slot += 1) {
        const itemIndex = offset + slot;
        const outcome = outcomes[slot];
        if (outcome.ok) {
          results[itemIndex] = outcome.workItem;
          consecutiveFailures = 0;
          continue;
        }
        const { error, link } = outcome;
        if (error instanceof ZentaoSessionExpiredError) {
          sessionExpiredError = error;
          results[itemIndex] = { ...link, readStatus: "failed", readIssues: [error.message] };
          errors.push({ kind, id: link.id, message: error.message });
          break;
        }
        consecutiveFailures += 1;
        const message = error instanceof Error ? error.message : String(error);
        results[itemIndex] = { ...link, readStatus: "failed", readIssues: [message] };
        errors.push({
          kind,
          id: link.id,
          message: `详情拉取失败 #${link.id || "未知"}：${message}`
        });
        if (consecutiveFailures >= 3 && !circuitBroken) {
          circuitBroken = true;
          errors.push({
            kind,
            message: `连续 ${consecutiveFailures} 个详情拉取失败，提前结束详情采集；已保留列表数据与已成功的详情，不阻塞整体输出。`
          });
        }
      }
    }
  } finally {
    await Promise.all(poolPages.map(workerPage => workerPage.close().catch(() => {})));
  }

  for (let i = 0; i < detailLinks.length; i += 1) {
    if (!results[i]) {
      const reason = sessionExpiredError
        ? sessionExpiredError.message
        : "前序详情连续失败，本单未读取";
      results[i] = { ...detailLinks[i], readStatus: "failed", readIssues: [reason] };
    }
  }

  return { workItems: results, errors, sessionExpired: Boolean(sessionExpiredError) };
}

function buildCollectionStats(workItems, startedAt) {
  const isScreenshotOnly = item =>
    item.readStatus === "partial"
    && Array.isArray(item.readIssues)
    && item.readIssues.length > 0
    && item.readIssues.every(issue => issue.includes("截图"));

  const completeCount = workItems.filter(item => item.readStatus === "complete").length;
  const screenshotPendingCount = workItems.filter(isScreenshotOnly).length;
  const partialCount = workItems.filter(item => item.readStatus === "partial" && !isScreenshotOnly(item)).length;
  const failedItems = workItems.filter(item => item.readStatus === "failed");

  return {
    durationMs: Math.max(0, Date.now() - startedAt),
    totalWorkItems: workItems.length,
    completeCount,
    screenshotPendingCount,
    partialCount,
    failedCount: failedItems.length,
    failedIds: failedItems.map(item => item.id).filter(Boolean)
  };
}

async function collectAssignedZentaoWorkItemsInContext(context, options = {}) {
  const startedAt = Date.now();
  const startUrl = options.url || DEFAULT_ZENTAO_URL;
  const maxTasks = Number(options.maxTasks || DEFAULT_MAX_TASKS);
  const maxBugs = Number(options.maxBugs || maxTasks);
  const pageSize = Number(options.pageSize || DEFAULT_MAX_TASKS);
  const loginWaitMs = Number(options.loginWaitMs || DEFAULT_LOGIN_WAIT_MS);
  const includeRawText = Boolean(options.includeRawText);
  const detailConcurrency = Number(options.detailConcurrency || DEFAULT_DETAIL_CONCURRENCY);
  const detailRetries = options.detailRetries ?? DEFAULT_DETAIL_RETRIES;
  const page = context.pages()[0] || await context.newPage();

  const state = {
    task: { listUrl: "", pagesVisited: [], linksFound: 0, workItems: [] },
    bug: { listUrl: "", pagesVisited: [], linksFound: 0, workItems: [] }
  };
  const collectionErrors = [];

  await page.goto(startUrl, { waitUntil: "domcontentloaded" });
  await waitForPageReady(page);
  await waitForLoginIfNeeded(page, loginWaitMs);

  let sessionExpired = false;
  for (const [kind, maxItems] of [["task", maxTasks], ["bug", maxBugs]]) {
    if (sessionExpired) break;
    const kindState = state[kind];
    try {
      if (kind === "bug") {
        await page.goto(startUrl, { waitUntil: "domcontentloaded" });
        await waitForPageReady(page);
      }

      const listScope = await openAssignedWorkItemList(page, startUrl, kind);
      kindState.listUrl = listScope.url();
      await setZentaoPageSize(listScope, pageSize);

      const linkResult = await extractPaginatedWorkItemLinks(
        page,
        listScope,
        kind,
        maxItems
      );
      kindState.pagesVisited = linkResult.pagesVisited;
      kindState.linksFound = linkResult.links.length;

      const detailLinks = linkResult.links.slice(0, maxItems);
      const detailBatch = await collectDetailsWithPool(context, kind, detailLinks, {
        includeRawText,
        detailConcurrency,
        detailRetries
      });
      kindState.workItems.push(...detailBatch.workItems);
      collectionErrors.push(...detailBatch.errors);
      sessionExpired = detailBatch.sessionExpired;
    } catch (error) {
      collectionErrors.push({
        kind,
        message: error instanceof Error ? error.message : String(error)
      });
    }
  }

  const allWorkItems = [
    ...state.task.workItems,
    ...state.bug.workItems
  ];
  const analysis = analyzeZentaoWorkItems(allWorkItems);
  const collectionStats = buildCollectionStats(analysis.workItems, startedAt);
  const result = {
    sourceUrl: startUrl,
    collectedAt: new Date().toISOString(),
    pageSizeRequested: pageSize,
    taskListUrl: state.task.listUrl,
    bugListUrl: state.bug.listUrl,
    taskPagesVisited: state.task.pagesVisited,
    bugPagesVisited: state.bug.pagesVisited,
    taskLinksFound: state.task.linksFound,
    bugLinksFound: state.bug.linksFound,
    ...analysis,
    collectionStats,
    collectionErrors
  };

  return {
    ...result,
    markdown: formatZentaoWorkItemAnalysisMarkdown(result)
  };
}

export async function collectAssignedZentaoWorkItems(options = {}) {
  const flightKey = JSON.stringify({
    url: options.url || DEFAULT_ZENTAO_URL,
    maxTasks: Number(options.maxTasks || DEFAULT_MAX_TASKS),
    maxBugs: Number(options.maxBugs || options.maxTasks || DEFAULT_MAX_TASKS),
    pageSize: Number(options.pageSize || DEFAULT_MAX_TASKS),
    includeRawText: Boolean(options.includeRawText)
  });
  return runZentaoSingleFlight(options, `collect:${flightKey}`, context =>
    collectAssignedZentaoWorkItemsInContext(context, options)
  );
}

export async function collectAssignedZentaoTasks(options = {}) {
  const result = await collectAssignedZentaoWorkItems(options);
  const tasks = result.workItems.filter(item => item.kind === "task").map(stripKind);
  const analysis = analyzeZentaoTasks(tasks);
  const legacyResult = {
    sourceUrl: result.sourceUrl,
    listUrl: result.taskListUrl,
    listPagesVisited: result.taskPagesVisited,
    collectedAt: result.collectedAt,
    pageSizeRequested: result.pageSizeRequested,
    taskLinksFound: result.taskLinksFound,
    ...analysis
  };
  return {
    ...legacyResult,
    markdown: formatZentaoAnalysisMarkdown(legacyResult)
  };
}
