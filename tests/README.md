# 测试

按模块建立同名测试目录，例如 `tests/SkillTree/`。使用虚构数据，避免提交个人练习记录。

第一批可验证的场景

- 两项前驱都未掌握时，可以直接标记后继为已掌握。回退前驱进度或新增连线后，已掌握和学习中的后继仍保留进度。
- 同一次练习同时服务论文写作和答辩时，累计时长只增加一次。
- 用户不打开教练建议也可以完成练习并保存成果。

## 科技树原型

- 运行 `node tests/UI/shared-root.cjs` 验证子树共享根节点、改名、状态、进度、连线、分离、删除与撤销。
- 运行 `node tests/UI/start-tree.cjs` 验证从节点直接建树、默认打开、修改和取消设置、删除后的回退。
- 运行 `node tests/UI/core-preview.cjs` 检查卡片预览、展开用途、收起、切换、空树与明确进入画布。
- 运行 `node tests/UI/core-tree.cjs` 检查核心树折叠、五层导航、用途自动保存、模拟生成与撤销。
- 运行 `node tests/UI/branches.cjs` 检查原地展开、子树编辑、多层返回、挂接、独立、删除和撤销。

- 运行 `node tests/UI/selection.cjs` 检查点选、正反向框选、追加、取消、缩放和平移后的选区，以及技能库接收选区。

- 运行 `node tests/UI/skill-lab.cjs` 检查多选、技能发散、数量限制、用途保存、撤销与模拟响应。运行 `python3 -B tests/SkillTree/deepseek_test.py` 检查本机服务的请求和返回。两组测试都不调用收费模型。

- 在仓库根目录运行 `node --test tests/SkillTree/*.test.cjs` 检查树与节点的增删改查、技能依赖和练习时间。只需要 Node.js。
- 若环境提供 Playwright 和 Chrome，可运行 `node tests/UI/prototype.cjs` 检查本地页面的桌面交互和右侧详情布局。测试使用独立浏览器上下文，测试结束后舍弃示例进度。
- 运行 `node tests/UI/connections.cjs` 检查画布拖放、连线方向、删除、撤销及位置保存。同样使用 Playwright 和 Chrome。
- 运行 `node tests/UI/peers.cjs` 检查平级技能拖动关联、列表选择、双向编辑、独立保存和撤销。
- 运行 `node tests/UI/core-menu.cjs` 验证核心树右键菜单、新增下一级、复用已有技能、本层添加、撤销和刷新。
- 运行 `node tests/UI/context-menu.cjs` 验证节点右键操作、菜单边界、撤销与键盘选择。
