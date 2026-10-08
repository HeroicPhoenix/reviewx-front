# ReviewX 前端开发入口

开始开发先阅读 `docs/开发进度.md`，以及后端 `/Users/mack/Documents/WorkSpace/IdeaProject/reviewx-server/docs/coding-standards.md`、`docs/项目概览.md` 和 `docs/开发进度.md`。项目整体索引保存在后端 `docs/源码索引.md`。

前端为 Vue 3、TypeScript、Pinia、Vite。HTTP 调用统一放 `src/api`，公共接口类型放 `src/types/api.ts`，可复用响应式逻辑放 `src/composables`。保持现有错误处理、登录失效处理和页面风格。

顺序刷题联动筛选通过 `/api/practice/filterOptions` 获取，不能从当前页题目推导全库选项。分类参数 `questionType` 对应后端 `QUESTION_CATEGORY`。保留异步请求序号保护与错误重试。

验证使用 `npm test` 和 `npm run build`。后端接口有变更时同时运行后端 `mvn test`。完成后更新两端开发进度；不能把模拟测试写成真实后端或线上验收。
