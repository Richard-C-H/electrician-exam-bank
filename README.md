# 电工证刷题 · 低压电工作业理论题库

在线访问：**https://richard-c-h.github.io/electrician-exam-bank/** ｜ 源码仓库：https://github.com/Richard-C-H/electrician-exam-bank

一个纯静态、可离线使用的刷题小程序（H5 / PWA）。打开浏览器即可刷题，也可以"添加到主屏幕"像 App 一样使用；托管在 GitHub Pages 上即可获得一个随时随地可访问的网址。

> ⚠️ 题库说明：本题库依据应急管理部门公开的低压电工作业理论考试题库及现行特种作业考核要点整理编写，**非官方发布真题**。考试范围与合格标准以当地应急管理部门最新规定为准。

## 功能特性

- **顺序练习**：按题库顺序逐题练习，自动定位到第一道未做过的题
- **随机练习**：打乱顺序抽题，检验真实掌握程度
- **章节练习**：9 大考点分类（电工基础、交流电与三相电路、安全用电与防触电、低压电器与保护、照明与线路敷设、电动机与变压器、电工仪表与测量、急救·防火·防雷防静电、法规与作业管理），按薄弱点突破
- **模拟考试**：20 题 / 15 分钟、50 题 / 40 分钟、100 题 / 90 分钟三种规格，倒计时结束自动交卷，80 分合格，交卷后给出成绩、错题回顾与解析
- **错题本**：答错自动收录，在错题本里重做答对后自动移出；可随时点开看解析，也可一键清空
- **收藏夹**：练习中一键收藏，专项复习
- **学习统计**：累计答题、正确率、近 7 天练习柱状图、各分类掌握度、最近考试记录
- **答题可无限重复**：每一轮练习/考试都可以"再做一轮 / 再考一次"，错题可反复重做，进度自动保存在本机
- **离线可用**：Service Worker 缓存全部资源，断网也能刷题（首次需联网加载）
- **数据本机存储**：学习记录保存在浏览器 localStorage（键 `dgz_state_v1`），不上传服务器

## 题库概况

| 项目 | 数量 |
| --- | --- |
| 总题量 | 227 题 |
| 判断题 | 113 题 |
| 单选题 | 99 题 |
| 多选题 | 15 题 |
| 分类 | 9 个 |

每道题包含：题型、所属分类、题干、选项、正确答案、解析。
题库版本 `1.0.0`，更新日期 `2026-12-21`。

## 目录结构

```
electrician-exam-bank/
├── index.html              # 入口页
├── manifest.webmanifest    # PWA 应用清单
├── sw.js                   # Service Worker（离线缓存）
├── css/
│   └── style.css           # 全部样式
├── js/
│   └── app.js              # 全部逻辑（路由、练习、考试、错题本、统计、本地存储）
├── data/
│   ├── bank-core.js        # 题库元信息、分类定义、题目数组入口
│   ├── bank-1.js           # 题库分片 1：电工基础 / 交流电与三相电路 / 电工仪表与测量
│   ├── bank-2.js           # 题库分片 2：安全用电与防触电 / 低压电器与保护 / 照明与线路敷设
│   └── bank-3.js           # 题库分片 3：电动机与变压器 / 急救·防火·防雷防静电 / 法规与作业管理
└── icons/
    ├── icon-192.png        # 应用图标
    └── icon-512.png        # 应用图标
```

## 本地运行

纯静态页面，不需要构建，也不需要后端。任选一种方式：

1. **直接双击打开** `index.html`（`file://` 方式可用，但 PWA/离线缓存不生效）。
2. **启动本地静态服务器**（推荐，可完整体验 PWA）：

   ```bash
   # Python 3
   python -m http.server 8080
   # 或 Node.js
   npx serve .
   ```

   然后浏览器访问 `http://localhost:8080`。

## 部署到 GitHub Pages

本项目已发布在 GitHub Pages，以下步骤供重新部署或fork 后参考：

1. 在 GitHub 新建一个公开仓库（本项目为 `Richard-C-H/electrician-exam-bank`）。
2. 把本项目全部文件推送到仓库的 `main` 分支（仓库根目录即 `index.html` 所在目录）：

   ```bash
   cd electrician-exam-bank
   git init
   git add .
   git commit -m "feat: 电工证刷题小程序 v1.0.1"
   git branch -M main
   git remote add origin https://github.com/Richard-C-H/electrician-exam-bank.git
   git push -u origin main
   ```

3. 打开仓库 **Settings → Pages**，在 **Build and deployment** 中选择：
   - Source：`Deploy from a branch`
   - Branch：`main`，目录 `/ (root)`
   - 点击 **Save**
4. 等待 1～2 分钟，访问 `https://richard-c-h.github.io/electrician-exam-bank/` 即可（fork 后把地址里的用户名换成自己的）。
5. 手机浏览器打开该网址后，可通过"添加到主屏幕"把小程序装到桌面，界面与全屏体验接近原生 App。

> 项目已内置空的 `.nojekyll` 文件，避免 GitHub Pages 用 Jekyll 处理静态资源。

## 如何更新题库

1. 打开 `data/bank-core.js`，在 `questions` 数组（或对应的 `bank-1/2/3.js` 分片）中追加题目，格式如下：

   ```js
   {
     id: "unique-id",          // 唯一编号
     type: "judge",            // judge 判断 | single 单选 | multi 多选
     category: "basic",        // 分类 id，见 bank-core.js 中的 categories
     question: "题干文字",
     options: ["正确", "错误"],
     answer: [0],              // 正确答案序号数组，从 0 开始
     analysis: "解析文字"
   }
   ```

2. 同步更新 `bank-core.js` 里的 `meta.total`、`meta.updated` 等元信息。
3. **把 `sw.js` 中的 `VERSION` 改成新版本号**（例如 `dgz-v1.0.2`），否则已安装的客户端会继续使用旧缓存。
4. 提交并推送到 GitHub，等待 Pages 重新发布。

## 免责声明

- 本题库仅供个人学习、复习使用，题目与解析由公开资料及现行考核要点整理编写，可能存在疏漏，**不是官方发布的考试真题**，也不构成任何考试承诺。
- 实际考试内容、形式与合格标准请以当地应急管理部门及考试机构的最新通知为准。
- 学习数据仅保存在你当前使用的浏览器本地，清除浏览器数据或更换设备/浏览器后不会同步。

## 许可

[MIT License](./LICENSE)