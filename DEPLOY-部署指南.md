# 《九炼成钢 Day 09 · 平安夜盲盒黑客松》双端上线与云联机指南

本目录已是**纯静态双端架构**（无需后端服务器运维，直接托管在 GitHub Pages）：

- **老师大屏展示端**：`index.html`（默认控场口令：`qieman666`）
- **学员互动端（手机/电脑通用）**：`student.html`（默认课堂口令：`qieman1224`，可在老师端右上角随时改）
- **免部署 HTML 作品在线运行器**：`work.html?sid=01`（同学直接上传 `.html` 单文件即可生成公网可扫码链接）

---

## 2 分钟开启全班 14 部手机跨网实时联机（Supabase 免费版）

> 不配 Supabase 时，默认运行在「同机多标签页演示模式」；配置后，全班同学用自己手机 4G/5G 或微信扫码即可实时抽卡、交作业、投票并秒级同步到老师大屏。

1. **创建免费项目**
   - 打开 [supabase.com](https://supabase.com) 登录 → `New Project`（Region 推荐选 `Northeast Asia (Tokyo)` 或 `Southeast Asia (Singapore)`，国内手机免翻墙直连最快）。
2. **一键建表与权限保护**
   - 进入左侧 `SQL Editor` → `New Query` → 打开本目录下的 [`supabase-init.sql`](./supabase-init.sql)，全选粘贴并点击 **Run**（已内置 `qieman666` 老师写权限保护与 Realtime 实时广播）。
3. **填入两行配置并推送到 GitHub**
   - 进入 Supabase 左侧 `Project Settings` → `Data API / API`，复制 **Project URL** 和 **anon public key**；
   - 打开本目录下的 [`config.js`](./config.js)，填入 `supabaseUrl` 与 `supabaseAnonKey`，提交推送（或直接在 GitHub 网页点开 `config.js` 编辑保存），等待约 30 秒 GitHub Pages 自动生效！
