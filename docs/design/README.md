# Design · Pokémon Name Gallery

沿用现有 warm editorial 配色、Inter/system sans、明暗主题、图片原始像素比例与 CSS focus 规则。保持现有比较布局与图像来源标签，不引入第二套 token。

**Executable owner:** [global.css](../../src/styles/global.css) and [shared layout](../../src/layouts/BaseLayout.astro). Change shared semantic roles there rather than creating a duplicate global token table. Preserve existing ordinary-page hierarchy, readable line length, native links, visible focus, contrast, and responsive behavior. Test desktop 1440×900 and mobile 440×956 CSS pixels (DPR3/touch), including the actual primary controls; a simulator is not a physical-phone test. Check existing theme and image error/fallback behavior.

Read [Wish interpretation](../wish/DESIGN.md) before navigation/product changes. No approved aesthetic redesign is implied by this document.

Feature goals and current/better design: [Feature Design](features/README.md). This is part of Design, not a separate governance owner.

## 实质 UI 改造验收

重大页面、布局或交互变更先定位本地 Design/Wish 和读者任务，参考 [Topinspo Design Vocabulary](https://topinspo.design/vocabulary) 或 [Web Interface Guidelines](https://vercel.com/design/guidelines) 等适用实例，记录具体问题、选用或拒绝的原则及可观察目标；不照搬参考站皮肤或新增重复 token。授权的共享设计标准可用时一并读取，本地设计与内容权威不变。

按名称找图、比较原图及识别来源是主任务；检查极长本地化名称、无结果、图像加载失败、实际选中/导航、真实图像原比例及来源标签。 按 [现有验收入口](../dev/WEBSITE_PASSPORT.md) 对比同条件改造前后，检查桌面 1440×900、Chrome 手机 440×956 CSS px/DPR3/触控以及适用主题、极端内容与状态，实际完成读者操作。PR 或任务记录包含准确候选、参考取舍、真实截图/测试、缺陷和未验证项；重大或审美不确定改造须独立复核，保留已有明确用户签收门禁。缺适用证据或重大缺陷不能标视觉 PASS；自检、独立审阅、真人认可和构建/部署分开。小改轻量验证，不因本规则新建 CI、修改托管配置或强制改版。
