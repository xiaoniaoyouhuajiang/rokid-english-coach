# English Coach · 乐奇眼镜英语陪练

适配 Rokid Glasses 的 AIUI 个人英语学习工具。使用镜腿滑动选择，点按确认，用返回手势返回；在模拟器可以点击操作，也可用方向键和 Enter。界面和讲解以英语为主，需要消歧时才用中文。

## 先试用（不需要 Rokid 登录）

1. 解压源码，进入包含 `app.json` 的目录，安装 Node.js 20 或以上版本。
2. 运行 `npx -y -p @yodaos-pkg/aix-cli aix preview .`；如果下载的是 AIX，改为 `npx -y -p @yodaos-pkg/aix-cli aix preview ./rokid-english-coach.aix`。
3. 打开命令输出的网址。选 **Expand + recite → Guided example → Confirm**，先读短文，然后点 **Start recall → Guided attempt → Confirm**，可查看转写反馈并进入首字母背诵。也可以在阅读或背诵时选 **Ask word / phrase → Guided example → Confirm**，查看 “at first” 的解释和使用场景，点 **Return** 回到原来的练习状态。

**Guided example** 和 **Guided attempt** 是本地示例，不调用云服务。真机只用语音和镜腿滑动/点按；遇到转写不对时选 **Say again**。模拟器可能不提供真实语音识别、英语播报或 Rokid 模型。在本地示例之外生成段落或解释词语，需要 Rokid 模型可用。

## 学习路径

| 入口 | 能做什么 |
| --- | --- |
| **Expand + recite** | 首页默认入口。说一句英语，确认转写后扩写成短文；先读，再填空背，再只看首字母背。读到不懂的表达可点 **Ask word / phrase**，说出它，查看英语释义、实际场景和例句，也可保存，返回时保留原练习步骤。 |
| **Word brainstorm** | 用语音说中文词语，例如「顺路」；了解英文表达、场景和近义区别，可继续用英语或中文对话，也可用这个表达生成背诵短文。 |
| **Vocab review** | 首页显示到期词汇数；翻卡或刚保存表达时，可选 **Use in passage** 用它生成新短文。「记得」后按 1、3、7、14、30 天回顾；「忘了」后 10 分钟重试。进度只保存在本地，不同步。 |
| **Topic inspiration** | 从 108 道原创 IELTS Speaking Part 1/2/3 风格题抽题；回答后进入扩写背诵，结束后自动抽同一筛选范围内的新题。 |
| **Passage library** | 6 篇原创短文和 2 段 VOA Learning English 节选，可领读、渐进背诵并保存其中的表达；不是官方 IELTS 题库或《新概念英语》原文。 |

### 使用省心英语里的素材

选择适合练习的小段：VOA 慢速适合领读，口语宝典适合练固定搭配，演讲中结构清楚的一小段适合背诵。请用下方的源码模板添加有权使用的短文；旧版已保存在同一设备里的个人短文仍可练习。应用不连接、不抓取省心英语，也不会导入其中的音频或整本教材。

要把允许使用的自备文本随项目装到眼镜，可把下面这块复制到 [`lib/materials.js`](lib/materials.js) 的 `PASSAGES` 数组内，替换 `text` 两个反引号之间的内容（建议 25–36 个单词、最多 220 个字符）。保存后重新预览或打包，仅在有权分享时分发打包后的文本。

```js
{
  title: 'My practice text',
  style: 'Personal excerpt',
  text: `I take a short walk after lunch. It helps me clear my mind before I go back to work.`,
  cue: 'Recall the habit first, then the reason.',
},
```

如要从这一段收藏词汇，可再添加与其他短文相同的 `entry`，填 `term`、`example`、`scene`、`contrast`。可以把出处写在 `sourceUrl` 里，方便回看。

内置两段直接节选自 Voice of America 发布的课程：[Level 1 · Lesson 1: Welcome!](https://learningenglish.voanews.com/a/lets-learn-english-lesson-one/3111026.html)（省略说话者标签）和 [Level 2 · Lesson 1: Budget Cuts](https://learningenglish.voanews.com/a/lets-learn-english-level-2-lesson1/3960391.html)（Professor Bot 台词）。根据 [VOA 版权声明](https://learningenglish.voanews.com/p/6021.html)，仅由 VOA 自行制作的材料属于公有领域，网站中的第三方授权内容不适用。

## 在眼镜上打开

1. 登录 [AIUI Studio](https://aiui.rokid.com/)，选择**本地导入**，导入解压后包含 `app.json` 的文件夹。
2. 先点预览；再在**构建与审核 → AIX 打包**中生成并保存新版本。
3. 连接眼镜，在手机 Hi Rokid App 中进入**设置 → 开发者选项 → AIUI → 更新眼镜资源**。等同步成功后，唤起乐奇并说「打开 English Coach 智能体」（如果在 Studio 设置了其他名字，使用那个名字）。流程见[官方真机调试指南](https://github.com/yodaos-project/AIUI/blob/main/documentation/0-guide/debug/real_device_debug.md)。
4. 如果已经配好 ADB 和眼镜开发调试，也可以按[官方 AIX CLI 调试指南](https://github.com/yodaos-project/AIUI/blob/main/documentation/0-guide/debug/cli_device_debug.md)运行 `aix install ./rokid-english-coach.aix`，再运行 `aix launch-page ./rokid-english-coach.aix pages/index/index`。

## Rokid 能力与边界

- **AI**：优先使用官方 [`LanguageModel`](https://github.com/yodaos-project/AIUI/blob/main/documentation/3-api/ai/language-model.md) 运行时服务，和官方 [AI Chat 示例](https://github.com/yodaos-project/AIUI/tree/main/samples/capabilities/pages/chat) 同一路径，无需在项目中设置 API Key。官方材料未承诺任意设备、账号或智能体都有免费额度；是否可用由运行时决定，也未证实它与眼镜内置 Agent 共用额度。本版不调用第三方模型。
- **转写**：官方 [`SpeechRecognitionSession`](https://github.com/yodaos-project/AIUI/blob/main/documentation/3-api/ai/speech-recognition.md) 支持协商热词（`phrases`）和上下文（`updateContext`）。仅当服务声明支持时，语音输入会用最近保存的表达和相关上下文辅助识别；考查背诵时不向识别器提供答案。若高级会话不可用，会尝试基础 `SpeechRecognition`。热词不能保证辨认同音词；先确认再评分，且结果只比较转写文本，不是发音分数。
- **电量**：顶部使用 AIUI [`navigator.getBattery()`](https://github.com/yodaos-project/AIUI/blob/main/documentation/3-api/device/battery-manager.md) 显示主机提供的电量；不支持的运行环境显示 **Battery —**。
- **播报**：使用官方 [`speechSynthesis`](https://github.com/yodaos-project/AIUI/blob/main/documentation/3-api/ai/speech-synthesis.md) 的英文音色。镜腿按键和 480 × 352 绿光显示参照官方 Rokid Glasses 规范；词库使用 `localStorage`，不需要 OPFS。
- **数据**：麦克风音频交由 Rokid 识别服务处理；确认后的文本、词语所在短文或用于扩写的已存词卡等相关上下文会发给 Rokid 的模型。词汇和复习进度保存在本地；本项目不保存原始音频，不把整段对话写入存储。

## 开发检查

```sh
npm test
npx -y -p @yodaos-pkg/aix-cli aix check .
npx -y -p @yodaos-pkg/aix-cli aix pack . -o ../rokid-english-coach.aix
```
