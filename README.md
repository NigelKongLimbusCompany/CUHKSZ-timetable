**2026 AI Vibe Coding 大赛**
主办单位 | 香港中文大学（深圳）人文社科学院跨文化交流学科部

**2026 AI Vibe Coding Competition**
Presented by the Division of Intercultural Communication
School of Humanities and Social Science
The Chinese University of Hong Kong, Shenzhen

---

# CUHKSZ Timetable — Course Planner & Academic Progress Tracker

**An integrated course planning and academic progress tracking tool for CUHK-Shenzhen students.**

[Live Demo](https://cuhksz-timetable.vercel.app/) | [GitHub Repository](https://github.com/NigelKongLimbusCompany/CUHKSZ-timetable)

---

# 中文介绍

## 1. 项目简介

CUHKSZ Timetable 是一款面向香港中文大学（深圳）在校学生的选课规划与学业进度管理工具。

在日常选课过程中，学生往往需要在不同页面之间反复查找课程信息、比较不同班别的上课时间，并手动检查课程之间是否存在时间冲突。同时，学生也难以直观地了解自己已经完成了多少专业修读要求，以及未来还需要修读哪些课程。

为解决这些问题，我们开发了 CUHKSZ Timetable，将课程搜索、智能排课、时间冲突检测和专业修读进度追踪整合到一个平台中，帮助学生更高效地规划课程安排和管理学业进度。

## 2. 目标用户与实际问题

**目标用户**

- 香港中文大学（深圳）在校本科生及研究生。

- 正在进行预选课或正式选课的学生。

- 希望提前规划课程安排的学生。

- 希望了解主修、副修完成情况的学生。

**我们希望解决的实际问题**

### 问题一：预选课流程繁琐，课程搜索与时间安排效率低

学生需要反复搜索课程代码或课程名称，查看不同课程的班别和上课时间，并手动判断课程之间是否冲突。这使得选课规划过程耗时且不够直观。

### 问题二：专业修读进度缺乏直观的可视化管理

学生需要对照专业培养方案，了解已经完成的课程、尚未完成的学分要求，以及当前计划修读的课程。仅通过传统课程清单难以快速掌握整体修读进度。

## 3. 核心功能

### 3.1 课程搜索与筛选（Course Search & Filtering）

提供集中式课程搜索和筛选功能，帮助学生更快找到符合需求的课程。

支持：

- 根据课程代码或课程名称搜索。

- 根据学院筛选课程。

- 根据学期筛选（秋季 / 春季）。

- 根据课程级别筛选（本科 / 研究生）。

- 根据上课星期筛选。

- 根据上课时间段筛选（上午 / 下午 / 晚间）。

- 仅显示当前课表下无时间冲突、无互斥问题的可选课程。

### 3.2 智能排课与冲突检测（Smart Timetable & Conflict Detection）

学生可以将感兴趣的课程加入排课方案，系统会自动将课程安排显示在每周课表中。

主要功能：

- 自动生成每周课程表。

- 检测课程之间的时间冲突，并显示具体冲突时间和课程。

- 提示互斥课程，帮助学生避免不合理的选课组合。

- 支持选择不同课程班别（Section）。

- 支持切换班别（Section）来调整上课时间。

- 支持自定义课程颜色，方便区分不同课程。

- 实时统计已选课程数量和总学分。

### 3.3 课表分享（Timetable Sharing）

学生可以通过分享链接保存和分享自己的排课方案。

分享链接会包含相应的课程选择信息，方便学生在不同设备上重新打开排课方案，或与同学讨论课程安排。

### 3.4 专业修读进度追踪（Academic Progress Tracker）

提供主修和副修专业修读进度可视化功能，帮助学生了解自己的学业完成情况。

主要功能：

- 选择对应的主修专业培养方案。

- 选择对应的副修专业培养方案。

- 查看专业培养方案中的课程及学分要求。

- 手动标记已经完成的课程。

- 自动统计已完成学分和剩余学分。

- 将当前排课方案中的课程识别为本学期拟选课程。

- 分别展示已修课程与拟选课程对应的进度。

- 按不同课程模块查看修读情况。

- 支持个性化学业进度展示，帮助学生更直观地追踪个人修读情况。

系统会结合已完成课程和当前拟选课程，展示整体修读进度及剩余学分情况。

### 3.5 课表与修读进度对照（Schedule & Progress Overview）

支持同时查看每周课程表和专业修读进度。

学生可以在规划当前学期课程的同时，观察这些课程对整体专业修读进度的影响，从而更全面地安排后续学期的学习计划。

### 3.6 移动端适配（Responsive Design）

针对不同设备的使用需求，对页面布局和交互进行响应式优化。

支持在桌面端和手机等移动设备上访问，使学生能够在不同屏幕尺寸下查看课程安排和学业进度，提升整体使用体验。

### 3.7 日历导出（Calendar Export）

课表可以导出为 `.ics` 文件，导入 Apple 日历、Google 日历、Outlook 等客户端后按周重复显示。

导出时可以指定学期第一周的周一与重复周数（默认 16 周）。每条上课时段生成一个每周重复事件，事件标题包含课程代码、班别与地点，方便与其他日程一起查看。

## 4. 使用方法（How to Use）

**Step 1 — 搜索课程**

进入课程搜索面板，输入课程代码或课程名称，也可以使用学院、学期、课程级别、上课星期和时间段等条件筛选课程。

**Step 2 — 添加课程并规划课表**

将感兴趣的课程加入排课方案，选择合适的班别。系统会自动更新每周课程表，并检测时间冲突及互斥课程。

**Step 3 — 调整课程安排**

根据自己的时间偏好切换班别，也可以修改课程颜色，方便管理个人课表。

**Step 4 — 查看学业进度**

切换至「专业修读进度」，选择自己的主修和副修方案，标记已经完成的课程，查看已修学分、拟选学分及剩余学分。

**Step 5 — 保存与分享**

使用分享功能生成包含当前排课方案的链接，方便保存或发送给其他同学。

**Step 6 — 导出到日历**

在课表页点击「导出日历」，确认第一周日期与重复周数后下载 `.ics` 文件，导入系统日历即可按周查看课程安排。

## 5. AI 工具使用说明（AI Tools）

本项目开发过程中使用了 Lovable、Gemini 和 DeepSeek Harness 作为 AI 辅助开发工具。

AI 工具主要用于辅助项目初始化、前端页面搭建及代码开发。其中，Lovable 主要用于将最初的想法转化为产品原型，并协助完成界面设计和初步框架搭建；Gemini 则用于后续功能的开发指导与代码实现，包括学期和时间筛选、专业进度条以及移动端适配等功能；DeepSeek Harness 用于本地代码审查与重构、性能与可访问性修复、单元测试编写以及部署调试，相关改动均由项目成员复核后提交。

在开发过程中，项目成员根据实际需求对 AI 生成的内容进行检查、调整和完善，并对课程搜索、排课逻辑、时间冲突检测和学业进度计算等功能进行测试。

AI 工具提高了开发效率，但最终的功能设计、需求判断、代码调整和产品测试仍由项目成员负责。

## 6. 用户反馈与改进（User Feedback & Improvements）

我们邀请了不同年级、不同专业背景的 CUHK-Shenzhen 在校学生体验产品，并根据他们的实际使用反馈进行迭代优化。

### User 1：个性化学业进度需求

- **用户背景：** 大一数学专业学生。

- **使用功能：** 专业修读进度追踪（Academic Progress Tracker）。

- **用户反馈：** 希望增加个性化进度条功能，使学生能够更直观地了解符合自身修读情况的学业进度。

- **发现的问题：** 原有进度展示在个性化程度方面仍有改进空间，不能充分满足不同学生的个人进度管理需求。

- **改进措施：** 根据用户建议，增加并优化个性化进度条功能，让学生能够更直观地追踪个人修读进度。

### User 2：移动端适配问题

- **用户背景：** 大二在校学生。

- **使用功能：** 产品整体体验，包括课程搜索、每周课程表和专业修读进度。

- **用户反馈：** 产品在手机端的适配效果不够理想，部分页面和功能在移动设备上的使用体验有待改善。

- **发现的问题：** 原有页面布局主要面向桌面端，在手机等小屏幕设备上的显示和交互不够友好。

- **改进措施：** 根据用户反馈，对页面布局和移动端适配进行优化，改善小屏幕设备上的显示效果和使用体验。

### 迭代总结

通过两位真实用户的体验反馈，我们发现课程规划工具不仅需要提供完整的功能，还需要关注不同学生的个性化需求以及不同设备上的使用体验。

我们根据反馈完成了相应改进，并将用户反馈纳入产品开发和持续迭代的过程。

## 7. 技术栈（Technology Stack）

- React 19

- TypeScript

- TanStack Start（TanStack Router + SSR）

- Tailwind CSS v4

- Vite

- bun（依赖管理与脚本）

- Vitest + Testing Library（单元与交互测试）

## 8. 重要说明（Important Notes）

- 课程代码与课程名称仅供规划参考。

- 课程数据来自学校课程目录的整理：部分班别没有上课时间，互斥与先修关系只覆盖了一部分。

- 本工具用于学业规划，不能替代学校官方的选课系统。

- 学业进度只统计所选培养方案内的课程，方案以外的学分不计入。

- 请始终以学校官方系统公布的开课与选课信息为准。

- 学业进度基于所选培养方案与手动标记的已完成课程计算，应作为规划参考，而非正式的学位审核结果。

## 9. 本地运行（Run Locally）

需要安装 Node.js。仓库同时提供 `bun.lock` 与 `package-lock.json`，开发时使用 bun，`npm install` 同样可用。

```bash

git clone https://github.com/NigelKongLimbusCompany/CUHKSZ-timetable.git

cd CUHKSZ-timetable

bun install

bun run dev

```

## 10. 部署（Deployment）

构建产物输出到 `.output`，由 nitro 决定运行目标：默认目标是 Cloudflare Workers，部署到普通 Node 主机时需要指定 `NITRO_PRESET=node-server`。

```bash

bun run build                               # Cloudflare Workers 预设（默认）

bunx wrangler --cwd .output/server deploy   # 部署到 Cloudflare Workers

NITRO_PRESET=node-server bun run build      # Node 预设

node .output/server/index.mjs               # 运行 Node 产物（端口默认 3000）

```

向 `main` 分支推送会触发 `.github/workflows/deploy.yml`，在自建主机上拉取最新提交并重启服务容器。

自建主机的容器默认跑的是 `npx vite`（开发模式，首屏会下发一百多个未打包的模块）。要换成生产产物，在服务器上执行 `bash /home/myweb/scripts/switch-to-production.sh --apply`：脚本会改写 1panel 的运行配置、重启容器、轮询本机端口确认页面已起来，失败自动回滚到原配置。同一台机器切换后首屏从约 14 MB 降到约 1 MB。

---

# English Version

## 1. Project Overview

CUHKSZ Timetable is an integrated course planning and academic progress tracking tool designed for students at The Chinese University of Hong Kong, Shenzhen (CUHK-Shenzhen).

During course registration, students often need to search for course information across different pages, compare available class sections, and manually check whether their selected courses overlap in time. Meanwhile, tracking progress toward major and minor degree requirements can also be challenging when academic information is presented mainly through separate course lists and study schemes.

To address these challenges, we developed CUHKSZ Timetable, which integrates course search, timetable planning, schedule conflict detection, and academic progress tracking into one platform.

Our goal is to make course planning more efficient and academic progress easier to understand.

## 2. Target Users & Problems

**Target Users**

- Undergraduate and postgraduate students at CUHK-Shenzhen.

- Students preparing for course pre-registration or registration.

- Students who want to plan their weekly schedules.

- Students who need to track their major and minor degree requirements.

**Problems We Aim to Solve**

### Problem 1: Complicated Course Search and Scheduling

Students often need to repeatedly search for courses, compare different class sections, and manually check scheduling conflicts. This makes course planning time-consuming and inefficient.

### Problem 2: Lack of Intuitive Academic Progress Tracking

Students need to refer to their study schemes to understand completed courses, remaining credit requirements, and future course plans. Traditional course lists do not always provide a clear overview of overall academic progress.

## 3. Key Features

### 3.1 Course Search & Filtering

Provides a centralized course search and filtering interface.

Supported features include:

- Search by course code or course name.

- Filter by school or department.

- Filter by semester (Fall / Spring).

- Filter by course level (Undergraduate / Postgraduate).

- Filter by day of the week.

- Filter by time slot (Morning / Afternoon / Evening).

- Show only courses that do not conflict with the current timetable or violate course-exclusion rules.

### 3.2 Smart Timetable & Conflict Detection

Students can add courses to their planning list and view them automatically arranged in a weekly timetable.

Key features include:

- Automatic weekly timetable generation.

- Automatic detection of overlapping class schedules.

- Notifications for mutually exclusive courses.

- Selection of different course sections.

- Selection of different course sections, which is how class times are changed.

- Customizable course colors.

- Real-time calculation of the number of selected courses and total credits.

### 3.3 Timetable Sharing

Students can generate a shareable link containing their current course selections.

Students can reopen their planned timetables on different devices or share them with classmates for discussion.

### 3.4 Academic Progress Tracker

Provides a visual overview of students' academic progress toward their major and minor requirements.

Key features include:

- Selection of major and minor study schemes.

- Display of course requirements and credit requirements.

- Manual marking of completed courses.

- Automatic calculation of completed and remaining credits.

- Integration of currently planned courses into progress calculations.

- Separate visualization of completed and planned credits.

- Progress tracking across different academic modules.

- Personalized academic progress visualization to help students track their individual degree progress.

### 3.5 Schedule & Progress Overview

Allows students to view their weekly timetable and academic progress side by side.

This helps students understand how their current course selections contribute to their overall degree requirements and make more informed decisions about future semesters.

### 3.6 Responsive Design

The application has been optimized for different screen sizes through responsive layout improvements.

Students can access the platform on both desktop and mobile devices, making it more convenient to review their course schedules and academic progress.

### 3.7 Calendar Export

A timetable can be exported as an `.ics` file, which repeats weekly once imported into Apple Calendar, Google Calendar, or Outlook.

The export dialog takes the Monday of the first teaching week and the number of weeks (16 by default). Every meeting becomes one weekly event, and the event title carries the course code, section, and location.

## 4. How to Use

**Step 1 — Search for Courses**

Use the search bar to find courses by course code or name. Apply additional filters such as school, semester, academic level, weekday, and time slot.

**Step 2 — Build Your Timetable**

Add courses to your selection list and choose the preferred class sections. The weekly timetable updates automatically.

**Step 3 — Check Scheduling Conflicts**

Review automatically detected time conflicts and course exclusion warnings. Adjust your selections or class sections accordingly.

**Step 4 — Track Academic Progress**

Open the Academic Progress section, select your major and minor study schemes, and mark the courses you have completed.

The system will calculate completed credits, planned credits, and remaining requirements.

**Step 5 — Share Your Timetable**

Generate a shareable link to save or share your current course plan.

**Step 6 — Export to Your Calendar**

Open "Export calendar", confirm the first week date and the number of weeks, then download the `.ics` file and import it into your calendar app.

## 5. AI Tools Used

Lovable, Gemini, and DeepSeek Harness were used as AI-assisted development tools during this project.

These tools supported the initial project setup, frontend development, and code generation. Lovable helped turn our initial idea into a working prototype and establish the website's visual design and basic structure. Gemini supported the implementation of features proposed later in the development process, including semester and time filters, undergraduate/postgraduate filters, and major and minor progress bars. Gemini also assisted with coding these features. DeepSeek Harness supported local code review and refactoring, performance and accessibility fixes, unit tests, and deployment debugging; every change was reviewed by team members before it was committed.

Team members reviewed and modified AI-generated code according to the actual project requirements and tested key functions, including course search, timetable scheduling, conflict detection, and academic progress calculations.

AI tools improved development efficiency, while project members remained responsible for product decisions, implementation adjustments, and functional validation.

## 6. User Feedback & Improvements

We invited CUHK-Shenzhen students from different academic years and majors to test our product. Their feedback helped us identify usability issues and implement improvements.

### User 1: Personalized Academic Progress Tracking

- **User Profile:** First-year Mathematics student.

- **Feature Tested:** Academic Progress Tracker.

- **Feedback:** The user suggested adding personalized progress bars to make it easier for students to understand and track their individual academic progress.

- **Problem Identified:** The existing progress visualization had room for improvement in terms of personalization and did not fully address individual academic tracking needs.

- **Improvement:** We implemented and improved the personalized progress bar feature based on the user's suggestion, making individual academic progress easier to track and understand.

### User 2: Mobile Responsiveness

- **User Profile:** Second-year undergraduate student.

- **Features Tested:** Overall product experience, including course search, weekly timetable, and academic progress tracking.

- **Feedback:** The user pointed out that the website was not sufficiently optimized for mobile devices, resulting in a less convenient experience on smartphones.

- **Problem Identified:** The original page layouts were primarily designed for desktop screens, making certain elements and interactions less user-friendly on smaller devices.

- **Improvement:** We optimized the page layouts and mobile responsiveness to improve the display and usability of the application on smaller screens.

### Iteration Summary

Feedback from these two students helped us identify two important aspects of product development: personalization and accessibility across different devices.

We implemented improvements based on their suggestions and incorporated real user feedback into our iterative development process.

## 7. Technology Stack

- React 19

- TypeScript

- TanStack Start (TanStack Router + SSR)

- Tailwind CSS v4

- Vite

- bun (dependency management and scripts)

- Vitest + Testing Library (unit and interaction tests)

## 8. Important Notes

- Course codes and course names are provided for reference.

- Course data is scraped from the university course catalogue: some sections have no meeting time, and exclusion/prerequisite relations are only partially covered.

- The tool is intended for academic planning and does not replace the official university course registration system.

- Only courses listed in the selected study scheme are counted, so credits earned outside the scheme are not reflected.

- Students should always verify actual course availability and registration information through the official university system.

- Academic progress calculations are based on the selected study schemes and manually marked completed courses. They should be used as a planning reference rather than an official degree audit.

## 9. Run Locally

Make sure Node.js is installed. The repository ships both `bun.lock` and `package-lock.json`; `bun install` matches what this project was developed against, and `npm install` also works.

```bash

git clone https://github.com/NigelKongLimbusCompany/CUHKSZ-timetable.git

cd CUHKSZ-timetable

bun install

bun run dev

```

## 10. Deployment

The build output goes to `.output`; nitro decides the runtime target. The default target is Cloudflare Workers, and a plain Node host needs `NITRO_PRESET=node-server`.

```bash

bun run build                               # Cloudflare Workers preset (default)

bunx wrangler --cwd .output/server deploy   # Deploy to Cloudflare Workers

NITRO_PRESET=node-server bun run build      # Node preset

node .output/server/index.mjs               # Run the Node build (PORT defaults to 3000)

```

Pushes to `main` also trigger `.github/workflows/deploy.yml`, which pulls the latest commit on the self-hosted host and restarts the service container.

The self-hosted container runs `npx vite` by default, so the first page load pulls over a hundred unbundled modules. To serve the production build instead, run `bash /home/myweb/scripts/switch-to-production.sh --apply` on that host: it rewrites the 1panel run configuration, restarts the container, polls the local port until the page answers, and rolls back automatically if it does not. On the same machine this drops the first load from roughly 14 MB to about 1 MB.
