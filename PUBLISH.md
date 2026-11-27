# 只推插件到 GitHub（不含 ERP 业务代码）

业务仓库继续走公司内网 Git；**仅插件**可单独建 GitHub 私有仓，给 Team Marketplace 用。

## 1. 导出插件

```powershell
cd D:\company\HhEmpower
.\scripts\export-github-repo.ps1
```

默认导出到 `D:\company\t-erp-page-plugin/`（不含 ERP 源码）。

导出脚本会先构建插件内置 MCP，并把 `mcp.json`、MCP 运行产物、Playwright 运行依赖和钉钉官方 DWS 多平台二进制一起放入导出目录。插件使用者安装后即可使用 Torna、禅道与钉钉只读工具，无需运行 `install-mcp.ps1`、全局安装 DWS 或安装 npm 依赖。

`dingtalk/` 独立技能集随仓库保留，不在 ERP 插件默认加载的 `skills/` 路径内。

自定义导出目录：

```powershell
.\scripts\export-github-repo.ps1 -ExportDir "D:\export\my-plugin"
```

## 2. 推到 GitHub

在 GitHub 新建**私有**仓库，例如 `t-erp-page-plugin`：

```powershell
cd D:\company\t-erp-page-plugin
git init
git add .
git commit -m "feat: t-erp-page cursor plugin v2.0.0"
git branch -M main
git remote add origin https://github.com/<你的账号>/t-erp-page-plugin.git
git push -u origin main
```

## 3. 挂到 Team Marketplace

**重要**：Team Marketplace 读的是 `.cursor-plugin/marketplace.json`（插件清单），不是单独的 `plugin.json`。  
若 Dashboard 显示 **0 plugins**，说明仓库里缺少 `marketplace.json`，补上后 push 再点 **Refresh**。

1. [cursor.com/dashboard](https://cursor.com/dashboard) → **Settings** → **Plugins**
2. **Team Marketplaces** → **Add Marketplace** → **Import from Repo**
3. 选 GitHub 私有仓 → 应解析出 `t-erp-page` → **Add to Marketplace**
4. 设 Team Access → Save
5. 若仍显示 0 plugins：点 **Refresh**；不行则删掉该 Marketplace 重新 Import

## 4. 以后更新

1. 改 `HhEmpower/skills/` 或 `rules/`、`commands/`、`agents/`
2. 若从 ERP 主仓同步：`.\scripts\sync-skills.ps1`
3. `.\scripts\export-github-repo.ps1` → 自动构建插件内置 MCP → 导出目录 `git push`
4. Dashboard **Refresh**（或开 Auto Refresh）

## 注意

- GitHub 仓里**不要**放 `src/`、`.env` 等业务代码
- 私有仓即可，不必公开
- 插件名为 `t-erp-page`
