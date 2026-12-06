
/* ==== lesson-data/engine.js ==== */
/* 教案生成引擎：以课时数据为唯一输入，生成十个环节的结构化内容。
 * 全部为本地确定性生成（不接 AI、不联网）；同一课时输出恒定，便于校验与打印。
 * 输出契约：build(lessonId) -> { lesson, chapter, prev, next, steps: { 1..10 } }
 * 每个 step = { no, name, title, subtitle, tags[4], summary, sections[] }
 * sections 类型：text / cards / kv / table / quiz / list / board / chart / framework
 */
(function () {
  const CAT = window.PEP_CATALOG;
  const STEP_NAMES = ['整体框架', '教材分析', '课前诊断', '教学目标', '重点难点', '教学方法', '思政设计', '教学内容生成', '学生后测分析', '课后应用拓展'];
  const flat = [];
  CAT.chapters.forEach(ch => ch.lessons.forEach(ls => flat.push({ lesson: ls, chapter: ch })));

  function locate(id) {
    const index = Math.max(0, flat.findIndex(x => x.lesson.id === id));
    const cur = flat[index];
    return {
      lesson: cur.lesson, chapter: cur.chapter,
      prev: flat[index - 1] ? flat[index - 1].lesson : null,
      next: flat[index + 1] ? flat[index + 1].lesson : null
    };
  }
  const short = (text, n) => { text = String(text || ''); return text.length > n ? text.slice(0, n) + '…' : text; };
  const expName = ls => ls.experiment ? ls.experiment.name : '本节演示与观察活动';
  const materials = ls => ls.experiment ? ls.experiment.materials : '教材情境图、教学挂图、演示视频与记录表';
  const safety = ls => ls.experiment ? ls.experiment.safety : '以观察、讨论与资料分析为主；涉及家庭观察须由家长陪同，不接触市电与高温部件。';
  const app = (ls, i) => ls.applications[i] || ls.applications[0];
  const con = (ls, i) => ls.concepts[i] || ls.concepts[0];
  const grade = ls => ls.book.startsWith('九') ? '九年级' : '八年级';
  const kindAdvice = {
    '概念建立': '采用“情境—冲突—定义—辨析—应用”的概念建立路径，突出概念适用条件。',
    '规律探究': '采用“提出问题—猜想假设—实验收集证据—分析论证—评估交流”的探究路径。',
    '实验测量': '采用“原理—器材—步骤—读数—数据处理—误差分析”的测量实验路径。',
    '应用实践': '采用“真实问题—原理拆解—方案设计—定量计算—决策评价”的应用路径。',
    '跨学科实践': '采用“需求分析—方案设计—制作调试—测试迭代—成果表达”的工程实践路径。'
  };

  /* ---------- 第 1 步：整体框架（沿用截图三栏图结构） ---------- */
  function framework(ls, ch) {
    const pre = {
      badge: '课前', tone: 'blue',
      items: ['微预习：通读教材，圈出“' + con(ls, 0) + '”“' + con(ls, 1) + '”等关键词',
        '前测自检：完成 4 道诊断题，暴露关于' + con(ls, 0) + '的前概念',
        '资料阅读：观看《' + expName(ls) + '》演示素材并记录一个疑问'],
      resources: [
        { icon: '✎', tone: 'green', title: short(expName(ls), 10), sub: '预习材料' },
        { icon: '◎', tone: 'red', title: '预习目标', sub: short(ls.core, 16) }
      ]
    };
    const columns = [
      { head: '知识点1：' + con(ls, 0) + '与情境观察', desc: '从生活现象到物理问题',
        steps: ['观察“' + app(ls, 0) + '”中的相关现象', '用规范语言描述并记录关键现象', '提出可探究的物理问题', '明确“' + con(ls, 0) + '”的物理含义'],
        resources: [{ icon: '✎', tone: 'green', title: short(expName(ls), 8), sub: '观察记录' }, { icon: '◆', tone: 'blue', title: short(con(ls, 0), 8), sub: '概念卡片' }] },
      { head: '知识点2：规律探究与实验论证', desc: '从实验证据到规律建构',
        steps: ['提出猜想并确定需要控制的变量', '完成“' + short(expName(ls), 14) + '”', '用表格或图像整理实验数据', '归纳结论：' + short(ls.core, 18)],
        resources: [{ icon: '∑', tone: 'blue', title: '实验数据', sub: '证据记录' }, { icon: '◆', tone: 'blue', title: '规律归纳', sub: '分析论证' }] },
      { head: '知识点3：' + con(ls, 2) + '与应用迁移', desc: '从规律理解到解决问题',
        steps: ['辨析前概念：“' + short(ls.misconceptions[0], 16) + '”', '完成一道典型例题并说明依据', '解释“' + app(ls, 1) + '”中的物理过程', '总结解决同类问题的方法'],
        resources: [{ icon: '✦', tone: 'orange', title: '典型例题', sub: '规律应用' }, { icon: '∿', tone: 'purple', title: short(app(ls, 1), 8), sub: '迁移应用' }] },
      { head: '知识点4：前沿拓展与价值引领', desc: '从物理规律到科学态度',
        steps: ['阅读本章科技与社会素材', '讨论相关技术的应用条件与影响', '联系“' + app(ls, 2) + '”提出改进设想', '体会严谨求实与数据诚信'],
        resources: [{ icon: '✦', tone: 'orange', title: '拓展阅读', sub: '科技前沿' }, { icon: '◇', tone: 'purple', title: '价值讨论', sub: '态度责任' }] }
    ];
    const post = {
      badge: '课后', tone: 'green',
      items: ['基础作业：' + con(ls, 0) + '、' + con(ls, 1) + '的概念辨析与基础训练',
        '拓展练习：结合“' + app(ls, 0) + '”的综合分析题',
        '项目调研：围绕“' + app(ls, 1) + '”检索资料并形成简报'],
      resources: [{ icon: '✎', tone: 'green', title: '实验设计', sub: '拓展与实践' }, { icon: '◆', tone: 'blue', title: '课堂展示', sub: '成果表达' }]
    };
    return {
      sections: [{ type: 'framework', pre, in: { banner: '课中：知识框架与学习路径', columns }, post, path: ['现象观察', '提出问题', '实验探究', '规律建构', '应用迁移', '价值引领'] }],
      summary: '按照“课前—课中—课后”组织《' + ls.title + '》教学全过程：课前完成预习与诊断，课中围绕 4 个知识点开展建构与探究，课后通过分层任务与拓展任务实现巩固提升。'
    };
  }

  /* ---------- 第 2 步：教材分析 ---------- */
  function analysis(ls, ch, prev, next) {
    return {
      summary: '《' + ls.title + '》属于' + ls.book + ch.title + '，对应 2022 年版义务教育物理课程标准“' + ch.theme + '”主题，是一节以“' + ls.kind + '”为主的课。',
      sections: [
        { type: 'kv', heading: '课标与课程定位', pairs: [
          { k: '课标主题', v: ch.theme + '（2022 年版义务教育物理课程标准）' },
          { k: '课型与课时', v: ls.kind + '；建议 ' + (ls.kind === '跨学科实践' ? '1—2 课时（含课外实践）' : '1 课时，探究量大的内容可拆为 2 课时') },
          { k: '核心结论', v: ls.core },
          { k: '关键实验', v: expName(ls) + '（' + (ls.experiment ? ls.experiment.type : '观察活动') + '）' }
        ] },
        { type: 'cards', heading: '地位与作用', columns: 3, items: [
          { title: '承上', tone: 'blue', desc: prev ? '衔接《' + prev.title + '》：' + short(prev.core, 34) : '本章起始内容，负责建立基本研究视角与测量规范。' },
          { title: '本节核心', tone: 'orange', desc: ls.core + ' 核心概念包括：' + ls.concepts.join('、') + '。' },
          { title: '启下', tone: 'green', desc: next ? '为《' + next.title + '》作铺垫：' + short(next.core, 34) : '为本册收束内容，承担综合运用与提升的任务。' }
        ] },
        { type: 'list', heading: '内容结构（备课时的知识主线）', ordered: true, items: [
          '情境与现象：' + ls.applications.join('；'),
          '概念与规律：' + ls.concepts.join(' → ') + '，最终落到“' + ls.core + '”',
          '证据与方法：' + expName(ls) + '，突出' + (ls.kind === '实验测量' ? '读数规范、数据处理与误差分析' : '控制变量、证据记录与分析论证'),
          '迁移与价值：由规律回到生活与科技应用，形成“从物理走向社会”的闭环'
        ] },
        { type: 'text', heading: '学情分析', paragraphs: [
          grade(ls) + '学生已具备初步的观察与简单实验能力，但容易把生活语言直接当作物理结论。本节需要把“' + con(ls, 0) + '”等日常表述转化为可测量、可检验的物理问题。',
          '典型前概念：①' + ls.misconceptions[0] + '；②' + ls.misconceptions[1] + '。教学不回避错误，而是把它们变成课堂探究的靶子。'
        ] }
      ]
    };
  }

  /* ---------- 第 3 步：课前诊断 ---------- */
  function diagnosis(ls, ch) {
    const questions = ch.quiz.map((q, i) => Object.assign({ level: i === 0 ? '基础回忆' : '概念理解' }, q));
    questions.push(
      { q: '请用自己的话解释：“' + ls.core + '”，并举出一个生活中的实例。', type: '简答', level: '前概念外显',
        answer: '要点：准确使用“' + con(ls, 0) + '”“' + con(ls, 1) + '”等概念，实例可选“' + app(ls, 0) + '”或“' + app(ls, 1) + '”。',
        analysis: '不要求背诵原文，重点看学生是否把结论与具体情境联系起来。' },
      { q: '关于“' + expName(ls) + '”：你预计要记录哪些现象或数据？操作时最需要注意的安全事项是什么？', type: '简答', level: '实验准备',
        answer: '记录内容与 ' + con(ls, 0) + ' 的变化相关；安全要点：' + safety(ls),
        analysis: '诊断学生是否具备基本的实验规划与安全意识，为课堂分组提供依据。' }
    );
    return {
      summary: '诊断目标是“让前概念显形”，不计入成绩。建议课前 8 分钟独立完成，教师按答题情况动态分组。',
      sections: [
        { type: 'quiz', heading: '课前诊断题（4 题，约 8 分钟）', questions },
        { type: 'table', heading: '典型迷思概念与课堂对策', columns: ['学生常见认识', '暴露方式', '课堂对策'], rows: ls.misconceptions.map((m, i) => [
          m, i === 0 ? '第 1—2 题的选择理由与简答表述' : '第 3 题举例与第 4 题实验规划',
          i === 0 ? '用“' + short(expName(ls), 16) + '”的证据制造认知冲突，再回到定义' : '组织对照观察与同伴互评，要求用物理概念重新表述'
        ]) },
        { type: 'list', heading: '诊断结果的使用', items: [
          '若第 1 题错误率超过 40%：课堂增加 5 分钟概念辨析，压缩拓展环节。',
          '若第 4 题普遍缺乏安全要点：先完成安全约定再分组，实验前逐组检查。',
          '按“概念清晰但实验薄弱 / 实验积极但表述不严”两类混合分组，便于互补。'
        ] }
      ]
    };
  }

  /* ---------- 第 4 步：教学目标（核心素养四维） ---------- */
  function goals(ls, ch) {
    return {
      summary: '目标全部使用可观测、可评价的行为动词，并与第 3 步诊断、第 9 步后测一一对应。',
      sections: [
        { type: 'cards', heading: '核心素养目标', columns: 4, items: [
          { title: '物理观念', tone: 'blue', bullets: [
            '能说出“' + ls.concepts.slice(0, 3).join('”“') + '”的含义及适用条件。',
            '能用“' + short(ls.core, 30) + '”解释“' + app(ls, 0) + '”的现象。' ] },
          { title: '科学思维', tone: 'orange', bullets: [
            '能通过比较、归纳或图像处理，从实验事实中概括出本节结论。',
            '能对“' + short(ls.misconceptions[0], 18) + '”的说法进行有依据的质疑与修正。' ] },
          { title: '科学探究', tone: 'green', bullets: [
            '能按方案完成“' + short(expName(ls), 16) + '”，规范使用器材并如实记录。',
            '能写出包含条件、证据与结论的实验报告，并进行一次自评或互评。' ] },
          { title: '科学态度与责任', tone: 'purple', bullets: [
            '能遵守安全规范：' + short(safety(ls), 30),
            '能结合本章素材讨论技术应用的社会价值，形成节能、安全或环保意识。' ] }
        ] },
        { type: 'table', heading: '目标—活动—评价一致性', columns: ['目标维度', '对应学习活动', '达成证据'], rows: [
          ['物理观念', '情境观察与概念辨析', '能独立解释一个新情境，而不是复述教材'],
          ['科学思维', '数据归纳与图像分析', '结论中包含变量关系与成立条件'],
          ['科学探究', expName(ls), '操作规范、数据完整、报告可复核'],
          ['态度与责任', '安全约定与科技议题讨论', '能指出具体风险或价值，不停留于口号']
        ] }
      ]
    };
  }

  /* ---------- 第 5 步：重点难点 ---------- */
  function keyPoints(ls) {
    return {
      summary: '重点来自课标与核心规律，难点来自学生前概念与抽象程度；二者不混写，难点必须配突破策略。',
      sections: [
        { type: 'kv', heading: '重点与难点', pairs: [
          { k: '教学重点', v: ls.core + '（核心概念：' + ls.concepts.slice(0, 3).join('、') + '）' },
          { k: '教学难点', v: '把实验现象上升为一般规律，并纠正“' + ls.misconceptions[0] + '”这一认识。' },
          { k: '关键能力', v: kindAdvice[ls.kind] || kindAdvice['规律探究'] }
        ] },
        { type: 'table', heading: '难点突破设计', columns: ['难点', '课堂表现', '突破策略', '评价证据'], rows: [
          ['结论的条件性', '把结论当成无条件口诀', '改变一个条件做对照实验，要求补写“在……条件下”', '学生结论中包含完整条件'],
          ['前概念干扰', ls.misconceptions[0], '以“' + short(expName(ls), 14) + '”的证据制造冲突，再建构新解释', '能指出原说法错在哪里'],
          ['表述不规范', ls.misconceptions[1], '提供规范表述范式，组织同伴互评与二次修改', '作业中术语与单位使用正确']
        ] },
        { type: 'list', heading: '易错点清单（板书固定保留区）', items: ls.misconceptions.concat(['公式或结论中的物理量必须对应同一对象、同一过程；单位先统一再代入。']) }
      ]
    };
  }

  /* ---------- 第 6 步：教学方法 ---------- */
  function methods(ls, ch) {
    return {
      summary: kindAdvice[ls.kind] || kindAdvice['规律探究'],
      sections: [
        { type: 'cards', heading: '教法与学法', columns: 4, items: [
          { title: '情境教学', tone: 'blue', desc: '以“' + app(ls, 0) + '”创设情境，把生活问题转化为物理问题。' },
          { title: '实验探究', tone: 'orange', desc: '以“' + short(expName(ls), 16) + '”为主线，学生经历证据获取全过程。' },
          { title: '问题链驱动', tone: 'green', desc: '围绕“' + con(ls, 0) + '”设置递进问题，推动由描述走向解释。' },
          { title: '合作与表达', tone: 'purple', desc: '小组分工、数据共享、结论答辩，训练规范的科学表达。' }
        ] },
        { type: 'kv', heading: '实验与器材准备', pairs: [
          { k: '实验名称', v: expName(ls) + '（' + (ls.experiment ? ls.experiment.type : '观察活动') + '）' },
          { k: '器材清单', v: materials(ls) },
          { k: '安全事项', v: safety(ls) },
          { k: '课前检查', v: '器材按组打包并试做一遍；准备备用件与异常数据预案。' }
        ] },
        { type: 'table', heading: '课时与媒体安排', columns: ['课时', '主要任务', '媒体与素材'], rows: [
          ['第 1 课时', '情境导入、概念建立、实验探究与初步结论', '演示素材、实验器材、数据记录表'],
          ['第 2 课时（可选）', '规律应用、错题讲评与迁移拓展', '典型例题、图像动画、分层作业单']
        ] }
      ]
    };
  }

  /* ---------- 第 7 步：思政设计 ---------- */
  function values(ls, ch) {
    return {
      summary: '思政元素从物理内容自然生长，不贴标签：依托本章科技与社会素材、安全规范与数据诚信展开。',
      sections: [
        { type: 'text', heading: '本章思政与科学态度素材', paragraphs: [ch.values] },
        { type: 'table', heading: '融入点设计', columns: ['教学环节', '融入元素', '活动设计', '评价要点'], rows: [
          ['情境导入', '科技成就与国家需求', '由“' + app(ls, 0) + '”引出相关工程或生活议题', '学生能说出技术与物理原理的联系'],
          ['实验探究', '求真务实与数据诚信', '异常数据不删除，需注明原因并讨论', '记录真实、可复核'],
          ['规律应用', '安全与规则意识', '围绕“' + short(safety(ls), 22) + '”制定小组安全约定', '能识别具体风险并给出措施'],
          ['拓展提升', '生态文明与责任意识', '结合“' + app(ls, 1) + '”讨论节能、环保或公共安全', '观点有依据，不停留于口号']
        ] },
        { type: 'list', heading: '讨论题（可选 1 题，3 分钟）', items: [
          '如果实验数据与预期不一致，应该怎样处理才符合科学精神？',
          '“' + app(ls, 2) + '”这项技术给生活带来便利的同时，需要注意哪些安全或环境问题？',
          '从“' + con(ls, 0) + '”的学习看，物理规律为什么能支撑工程决策？'
        ] }
      ]
    };
  }

  /* ---------- 第 8 步：教学内容生成（教学过程 + 板书） ---------- */
  function teaching(ls, ch) {
    const rows = [
      ['情境导入', '3′', '呈现“' + app(ls, 0) + '”情境，追问其中与“' + con(ls, 0) + '”相关的现象。', '观察、描述并提出想研究的问题。', '激活经验，形成学习期待'],
      ['提出问题与猜想', '5′', '把问题聚焦到可探究变量，板书猜想并追问依据。', '作出猜想，说明需要控制或测量的量。', '把生活问题转化为可检验问题'],
      ['实验探究', '15′', '组织“' + short(expName(ls), 18) + '”，强调：' + short(safety(ls), 26), '分工操作、读数记录，标注异常数据。', '获取一手证据，落实安全与规范'],
      ['分析论证', '8′', '引导用表格或图像处理数据，追问结论成立的条件。', '归纳并表述：“' + short(ls.core, 26) + '”。', '由证据走向规律'],
      ['巩固应用', '8′', '呈现“' + app(ls, 1) + '”新情境与典型例题，针对前概念追问。', '独立解答并互评，修正“' + short(ls.misconceptions[0], 14) + '”类表述。', '检验迁移，纠正迷思概念'],
      ['小结与作业', '6′', '用问题链回扣学习目标，布置分层作业。', '口述本节收获与一个仍不明白的问题。', '形成结构，暴露剩余疑点']
    ];
    return {
      summary: '按 45 分钟设计，探究与论证合计 23 分钟，保证学生有完整的证据获取与表达时间。',
      sections: [
        { type: 'table', heading: '教学过程（《' + ls.title + '》）', columns: ['环节', '时间', '教师活动', '学生活动', '设计意图'], rows, compact: true },
        { type: 'board', heading: '板书设计', title: ls.chapter + ' 第' + ls.no + '节 ' + ls.title, lines: [
          { text: '一、情境与问题：' + app(ls, 0), indent: 0 },
          { text: '二、核心概念：' + ls.concepts.slice(0, 4).join('　'), indent: 0 },
          { text: '三、实验：' + expName(ls), indent: 0 },
          { text: '记录：现象 / 数据表格 / 图像', indent: 1 },
          { text: '四、结论：' + ls.core, indent: 0 },
          { text: '五、应用：' + app(ls, 1) + '；' + app(ls, 2), indent: 0 },
          { text: '易错提醒：' + ls.misconceptions[0], indent: 0 }
        ] },
        { type: 'list', heading: '课堂问题链', ordered: true, items: [
          '你观察到的现象中，哪些是可以测量或比较的？',
          '要验证关于“' + con(ls, 0) + '”的猜想，需要控制什么、改变什么、测量什么？',
          '这组数据支持还是反对你的猜想？有没有反例？',
          '结论“' + short(ls.core, 24) + '”成立需要哪些条件？',
          '把结论用于“' + app(ls, 1) + '”，分析链条应当怎样写才完整？'
        ] }
      ]
    };
  }

  /* ---------- 第 9 步：学生后测分析 ---------- */
  function assessment(ls, ch) {
    const questions = [
      { q: '【基础】请准确写出本节的核心结论，并标明其中各物理量或关键词的含义。', type: '填空与解释', level: '基础',
        answer: ls.core + ' 关键词：' + ls.concepts.slice(0, 3).join('、') + '。',
        analysis: '与第 4 步“物理观念”目标对应，重点看条件与术语是否完整。' },
      { q: '【提升】结合“' + app(ls, 0) + '”或“' + app(ls, 1) + '”，写出一条完整的“现象—依据—结论”分析链。', type: '简答', level: '提升',
        answer: '依据应指向“' + short(ls.core, 30) + '”，并正确使用“' + con(ls, 0) + '”等概念。',
        analysis: '与“科学思维”目标对应，只看结论不给满分，必须呈现依据。' },
      { q: '【挑战】如果重做“' + expName(ls) + '”，你会如何改进方案以减小误差、提高安全性或增强结论可信度？', type: '实验设计', level: '挑战',
        answer: '可从控制变量、多次测量、仪器精度、数据复核等方面作答；安全上注意：' + safety(ls),
        analysis: '与“科学探究”目标对应，鼓励提出可操作的改进而非空泛要求。' }
    ];
    return {
      summary: '后测与课前诊断同维度、不同情境，用于判断“前概念是否真正转变”。统计图为示例数据，演示分析流程。',
      sections: [
        { type: 'quiz', heading: '后测题（分层，约 10 分钟）', questions },
        { type: 'chart', heading: '班级维度达成情况（示例数据）', unit: '%', bars: [
          { label: '概念理解', value: 84 }, { label: '规律应用', value: 76 },
          { label: '实验探究', value: 68 }, { label: '迁移创新', value: 55 }
        ] },
        { type: 'table', heading: '评价量规与教学行动', columns: ['达成水平', '典型表现', '后续教学行动'], rows: [
          ['优秀（≥85%）', '能解释新情境并指出结论条件', '提供开放性任务，如改进实验或检索科技应用'],
          ['达标（60%—84%）', '结论正确但分析链不完整', '安排“现象—依据—结论”句式训练与同伴互评'],
          ['需支持（<60%）', '仍持有“' + short(ls.misconceptions[0], 16) + '”类认识', '重做一次关键对照实验，进行小组辅导与二次测评']
        ] }
      ]
    };
  }

  /* ---------- 第 10 步：课后应用拓展 ---------- */
  function extension(ls, ch) {
    return {
      summary: '作业按“基础必做—提升选做—挑战项目”分层，总量控制在学科规定时长内，突出真实情境与安全边界。',
      sections: [
        { type: 'cards', heading: '分层作业', columns: 3, items: [
          { title: '基础（必做）', tone: 'blue', bullets: ['完成“' + con(ls, 0) + '”“' + con(ls, 1) + '”概念辨析各 2 题。', '用一句话写出本节结论及其条件。'] },
          { title: '提升（选做）', tone: 'orange', bullets: ['完成一道以“' + app(ls, 0) + '”为背景的综合题。', '整理一张“概念—规律—应用”思维导图。'] },
          { title: '挑战（项目）', tone: 'green', bullets: ['围绕“' + app(ls, 1) + '”完成 200 字科技简报。', '提出一个可在家安全完成的观察或改进方案。'] }
        ] },
        { type: 'kv', heading: '家庭观察与安全约定', pairs: [
          { k: '观察任务', v: '记录一个与“' + con(ls, 0) + '”有关的家庭现象，写出你的解释与疑问。' },
          { k: '安全约定', v: safety(ls) + ' 家庭任务一律由家长知情陪同，不拆电器、不接触市电、不使用明火与高温。' },
          { k: '提交形式', v: '照片或文字记录 + 80 字分析；不要求购买任何器材。' }
        ] },
        { type: 'list', heading: '拓展阅读与素材', items: [
          '本章科技与社会素材：' + ch.values,
          '主题检索建议：' + ls.applications.join('；'),
          '下节预告：' + (ls.__next ? '《' + ls.__next + '》，请带着“它与本节结论有什么联系”的问题预习。' : '本章内容已结束，建议完成章末整理与自我评价。')
        ] }
      ]
    };
  }

  function build(lessonId) {
    const { lesson: ls, chapter: ch, prev, next } = locate(lessonId || CAT.defaultLessonId);
    ls.__next = next ? next.title : null;
    const builders = [framework, analysis, diagnosis, goals, keyPoints, methods, values, teaching, assessment, extension];
    const steps = {};
    builders.forEach((fn, i) => {
      const out = fn(ls, ch, prev, next);
      const no = i + 1;
      steps[no] = Object.assign({
        no, name: STEP_NAMES[i],
        title: no === 1 ? '课前—课中—课后一体化学习路径' : STEP_NAMES[i] + ' · ' + ls.title,
        subtitle: '《' + ls.book + '》· ' + ls.chapter + ' · 第' + ls.no + '节 ' + ls.title,
        tags: no === 1 ? ['课前预习', '课中建构', '课后巩固', '路径闭环']
          : [ls.kind, ch.theme, '第 ' + ls.no + '节 ' + ls.title, '2022 版课标'],
        summary: ''
      }, out);
    });
    return { lesson: ls, chapter: ch, prev, next, steps, stepNames: STEP_NAMES };
  }

  /* 资料参考面板：该课时的完整素材包 */
  function materialsOf(ls, ch) {
    return [
      { group: '实验与探究', items: [
        { title: expName(ls), desc: (ls.experiment ? ls.experiment.type + '；器材：' + materials(ls) : '观察活动'), step: 6 },
        { title: '安全操作要点', desc: safety(ls), step: 6 }
      ] },
      { group: '概念与规律', items: [
        { title: '核心结论', desc: ls.core, step: 5 },
        { title: '核心概念词', desc: ls.concepts.join('、'), step: 2 },
        { title: '易错与前概念', desc: ls.misconceptions.join('；'), step: 3 }
      ] },
      { group: '情境与媒体', items: ls.applications.map((a, i) => ({ title: a, desc: ['情境导入素材', '规律应用素材', '拓展讨论素材'][i] || '拓展素材', step: i === 0 ? 8 : 10 })) },
      { group: '评价与题目', items: ch.quiz.map((q, i) => ({ title: '章级诊断题 ' + (i + 1) + '（' + q.type + '）', desc: q.q, step: 3 })) },
      { group: '阅读与思政', items: [{ title: '本章科技与社会素材', desc: ch.values, step: 7 }] }
    ];
  }

  window.LessonEngine = { build, locate, materialsOf, stepNames: STEP_NAMES, list: flat };
})();

