# 留白-教练系统-过你想过的生活

**留白-教练系统** 是一个桌面网页测试版。把想学的事拆成技能，自己决定先练什么。可以画出学习顺序，标记进度，也可以在一个技能里继续拆分子树。

![核心树卡片预览](docs/preview.png)

## 开始使用

下载仓库 ZIP 文件并解压，双击 [prototypes/SkillTree/index.html](prototypes/SkillTree/index.html)。保留整个 `prototypes/SkillTree/` 目录即可离线使用。

- 单击核心树卡片预览技能，再点「进入此层」打开画布。点「设为默认打开」记住常用的树。
- 双击画布空白处添加技能。拖动节点上的加号连接技能。选中节点后点「新建下一层」，它会成为新子树的根节点。
- 在右侧直接修改技能名称、用途和掌握状态。选择「开始练习」记录投入的时间。

示例数据均为虚构。修改和练习记录保存在当前浏览器本地，不会同步到 GitHub。更换浏览器、移动文件或清除浏览器数据可能影响本地记录的读取。

## 目录导航

[六个产品模块](prototypes/README.md) · [科技树代码分类](prototypes/SkillTree/README.md) · [桌面操作说明](prototypes/UI/README.md)

## 可选的 AI 技能库

默认使用离线示例。如需接入 DeepSeek，在项目根目录运行 `python3 prototypes/SkillTree/ai/deepseek.py`，按终端提示输入自己的密钥，在「AI 技能库」设置中填写临时连接码。使用在线生成功能会向 DeepSeek 发送相关技能名称，可能产生费用。请勿把密钥写入仓库。

## 验证

运行 `node --test tests/SkillTree/*.test.cjs` 检查技能树逻辑。浏览器交互测试需要 Playwright 和 Chrome，详见[测试说明](tests/README.md)。
