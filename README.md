# English Coach · 乐奇眼镜英语陪练

适配 Rokid Glasses 的 AIUI 个人英语学习工具。使用镜腿滑动选择，点按确认，用返回手势返回；在模拟器可以点击操作，也可用方向键和 Enter。界面和讲解以英语为主，需要消歧时才用中文。

## 先试用（不需要 Rokid 登录）

1. 解压源码，进入包含 `app.json` 的目录，安装 Node.js 20 或以上版本。
2. 运行 `npx -y -p @yodaos-pkg/aix-cli aix preview .`；如果下载的是 AIX，改为 `npx -y -p @yodaos-pkg/aix-cli aix preview ./rokid-english-coach.aix`。
3. 打开命令输出的网址。选择 **Coach chat → Guided example → Confirm**，看到纠正后选择 **Repeat sentence → Type**。输入 `i am interesting in photography.` 再点 **Check text → Confirm**，可看到 `[interested]` 被标出。练完两遍可以结束，也可以再练第三遍。

**Guided example** 是明确标记的内置示例，不会调用云服务。**Topic inspiration**、**Passage library**、**Vocab review** 也不依赖大模型；可通过 **Type** 手动输入跟读/背诵尝试。模拟器可能不提供真实语音识别、英语播报或 Rokid 模型；输入任意句子做生成仍需要 Rokid 模型可用。

## 学习路径

| 入口 | 能做什么 |
| --- | --- |
| **Coach chat** | 先核对转写；可以重说或用键盘编辑。确认后查看自然例句、英语解释、使用场景、近义对比和追问；可以跟读 2–3 遍、扩写例句或保存表达。 |
| **Expand + recite** | 把一句话变成小段落；先读，再填空背，再只看首字母背。犯错时先用结构提示重建意思，再看少量遗漏/不一致的词。 |
| **Word brainstorm** | 中文输入词语，例如「顺路」；了解英文表达、场景和近义区别，再继续用英语或中文聊。 |
| **Vocab review** | 按场景回想表达，翻卡看例句和近义对比。「记得」后按 1、3、7、14、30 天回顾；「忘了」后 10 分钟重试。进度仅保存在当前设备或模拟器存储，不同步。 |
| **Topic inspiration** | 从 108 道原创 IELTS Speaking Part 1/2/3 风格题抽一题，可直接进入陪练。 |
| **Passage library** | 6 篇原创短文和 2 段 VOA Learning English 节选，可领读、渐进背诵并保存其中的表达；不是官方 IELTS 题库或《新概念英语》原文。 |

### 使用省心英语里的素材

选择适合练习的小段：VOA 慢速适合跟读，口语宝典适合练固定搭配，演讲中结构清楚的一小段适合背诵。有权使用的短文可在有键盘的模拟器里点 **Passage library → Add my text** 输入（至少 5 个英文单词，最多 220 个字符），再点 **Add to library → Practise passage**。AIX CLI 模拟器的输入框不支持系统粘贴快捷键，输入时建议使用小写；想直接粘贴，请用下方的源码模板。应用内添加的内容只存当前设备或模拟器的本地存储，不会打包或同步到眼镜。应用不连接、不抓取省心英语，也不会导入其中的音频或整本教材。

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
- **转写**：官方 [`SpeechRecognitionSession`](https://github.com/yodaos-project/AIUI/blob/main/documentation/3-api/ai/speech-recognition.md) 支持协商热词（`phrases`）和上下文（`updateContext`）。仅当服务声明支持时，英语陪练传最近保存的表达，聊天传上一次回复作为上下文；跟读和背诵不把答案塞进转写上下文。若高级会话不可用，会尝试基础 `SpeechRecognition`。热词是提示，不保证辨认同音词；先确认再评分，且结果只比较转写文本，不是发音分数。
- **播报**：使用官方 [`speechSynthesis`](https://github.com/yodaos-project/AIUI/blob/main/documentation/3-api/ai/speech-synthesis.md) 的英文音色。镜腿按键和 480 × 352 绿光显示参照官方 Rokid Glasses 规范；词库使用 `localStorage`，不需要 OPFS。
- **数据**：麦克风音频交由 Rokid 识别服务处理；确认后的文本和上一轮上下文会发给 Rokid 的模型。保存词汇和复习进度使用本地存储；本项目不保存原始音频，不把整段对话写入存储。

## 开发检查

```sh
npm test
npx -y -p @yodaos-pkg/aix-cli aix check .
npx -y -p @yodaos-pkg/aix-cli aix pack . -o ../rokid-english-coach.aix
```
