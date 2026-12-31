export type BookCoverStyle = 'ink' | 'forest' | 'burgundy' | 'indigo' | 'ochre';

export type ChapterStatus = 'draft' | 'revising' | 'final';

export interface RevisionSnapshot {
  id: string;
  label: string;
  timestamp: string;
  note: string;
  content: string;
}

export interface Chapter {
  id: number;
  title: string;
  content: string;
  status?: ChapterStatus;
  updatedAt?: string;
  revisions?: RevisionSnapshot[];
  revision?: number;
}

export interface Book {
  id: number;
  title: string;
  subtitle?: string;
  author: string;
  genre?: string;
  description: string;
  progress: string;
  targetWords?: number;
  lastEdited: string;
  coverStyle?: BookCoverStyle;
  chapters: Chapter[];
  revision?: number;
  wordCount?: number;
  chapterCount?: number;
}

export const COVER_THEMES: Record<
  BookCoverStyle,
  {
    name: string;
    bg: string;
    spine: string;
    accent: string;
    border: string;
    text: string;
    subtext: string;
  }
> = {
  ink: {
    name: '松烟墨',
    bg: 'from-[#2a2725] via-[#1f1d1b] to-[#161413]',
    spine: 'bg-[#12100f]',
    accent: 'text-[#d4b079]',
    border: 'border-[#d4b079]/35',
    text: 'text-[#f6efe4]',
    subtext: 'text-[#bfb3a2]',
  },
  forest: {
    name: '黛松绿',
    bg: 'from-[#22352c] via-[#1a2922] to-[#131e19]',
    spine: 'bg-[#0f1713]',
    accent: 'text-[#d7be8a]',
    border: 'border-[#d7be8a]/35',
    text: 'text-[#f3f0e8]',
    subtext: 'text-[#aebcb3]',
  },
  burgundy: {
    name: '绛红泥',
    bg: 'from-[#4a2224] via-[#3a191b] to-[#291112]',
    spine: 'bg-[#1f0c0d]',
    accent: 'text-[#e2c28b]',
    border: 'border-[#e2c28b]/35',
    text: 'text-[#faf2e8]',
    subtext: 'text-[#ccb3af]',
  },
  indigo: {
    name: '藏青靛',
    bg: 'from-[#1f2b3d] via-[#182230] to-[#111822]',
    spine: 'bg-[#0c121b]',
    accent: 'text-[#d8c395]',
    border: 'border-[#d8c395]/35',
    text: 'text-[#f0f3f7]',
    subtext: 'text-[#aeb9c9]',
  },
  ochre: {
    name: '古籍赭',
    bg: 'from-[#5a3d28] via-[#472f1e] to-[#342114]',
    spine: 'bg-[#26180e]',
    accent: 'text-[#f0d8a8]',
    border: 'border-[#f0d8a8]/35',
    text: 'text-[#fcf5ea]',
    subtext: 'text-[#d5bfa8]',
  },
};

export const demoBooks: Book[] = [
  {
    id: 1,
    title: "夜半钟声",
    subtitle: "江南旧城雨夜纪事",
    author: "李明",
    genre: "怀旧悬疑",
    description:
      "一段发生在江南小城的怀旧悬疑故事。窗外雨声不断，钟声回荡，旧屋地板下的泛黄笔记本，正一点点揭开尘封十年的秘密。",
    progress: "45%",
    targetWords: 30000,
    lastEdited: "2026-11-28",
    coverStyle: "ink",
    chapters: [
      {
        id: 1,
        title: "第一章：雨夜",
        status: "revising",
        updatedAt: "今天 21:40",
        revisions: [
          {
            id: "r1",
            label: "初稿 · 3小时前",
            timestamp: "2026-11-28 18:20",
            note: "加重了雨夜环境的压抑感，精简开篇描写",
            content: `窗外细雨如丝，夜色朦胧。李明坐在红木书桌前，手中的笔微微颤抖，迟迟没有落下。这是他来到这个小城的第三个月，依然未能适应这里的寂静。

桌上的稿纸堆叠，记录着无数个不眠之夜的思绪。每一个字都像是一块沉重的石头，压在心头，让他喘不过气来。窗外偶尔传来的几声钟响，让他感到一阵莫名的不安。

记忆深处，那场大火仿佛从未熄灭，每当闭上眼，就能看见那些跳动的火苗吞噬着一切。那些过往的记忆像藤蔓般纠缠，让他无法解脱。`,
          },
          {
            id: "r2",
            label: "构思草稿 · 昨天",
            timestamp: "2026-11-27 23:10",
            note: "确立镜子与杂货店老板的意象",
            content: `窗外下雨了，天很黑。李明坐在书桌前想写点什么，却怎么也写不下去。来到小城已经三个月，夜里安静得让人心慌。

桌上的稿纸越堆越高。每写一个字都很沉重。远处古寺的钟声忽然响了起来，在雨夜里显得格外清晰。`,
          },
        ],
        content: `窗外细雨连绵，夜色如墨。李明坐在书桌前，手中的笔迟迟没有落下。这是他来到这个小城的第三个月，依然未能适应这里的寂静。

桌上的稿纸堆叠，记录着无数个不眠之夜的思绪。每一个字都像是一块沉重的石头，压在心头，让他喘不过气来。窗外偶尔传来的几声钟响，让他感到一阵莫名的不安。

记忆深处，那场大火仿佛从未熄灭，每当闭上眼，就能看见那些跳动的火苗吞噬着一切。那些过往的记忆像藤蔓般纠缠，让他无法解脱。他时常想，如果那天晚上他没有推开那扇门，一切会不会不同。

屋子里弥漫着一股淡淡的霉味，混杂着窗外飘进的雨水气息。李明起身，走到那面满是灰尘的镜子前。镜中映出一张憔悴的脸，眼神中透着疲惫与迷茫。

小城的人们总是沉默寡言，仿佛每个人都守着一个不可告人的秘密。他在杂货店买烟时，老板那双浑浊的眼睛总是盯着他看，仿佛要把他看穿。

钟声再次响起，这次似乎比往常更加沉重。那是一种压抑的共鸣，在空旷的房间里回荡，仿佛有人在远方呼唤着他的名字。李明握紧了拳头，指甲陷入掌心，刺痛感让他保持清醒。

他在想，这里的钟声是否真的只是一种报时？或者，它是在提醒这里的人们，时间正在悄无声息地流逝？

他回过头，看向那张堆满了稿纸的书桌。他在那里寻找着答案，但答案似乎总是躲在阴影里。

雨势渐渐增大，敲打着窗棂发出急促的声响。他感到一种孤独，像是被世界遗弃的孤岛。

他深吸一口气，坐回桌前，重新拾起笔。不管真相是什么，他必须写下去。这是他唯一的救赎。

夜色深沉，钟声未止。李明在纸上写下了第一个字，笔尖的沙沙声掩盖了雨的哀鸣。

一切，才刚刚开始。`,
      },
      {
        id: 2,
        title: "第二章：钟声",
        status: "draft",
        updatedAt: "昨天 23:15",
        content: `钟声沉闷地敲响，仿佛在警示着某种即将到来的危机。李明走到窗边，推开窗户，冷风扑面而来，夹杂着泥土与枯叶的气息。

青石板铺就的长巷浸在雨雾里，昏黄的路灯拉长了屋檐垂落的阴影。小城的人们依旧平静地生活着，没有人注意到这里悄然发生的剧变。或者说，他们默契地选择了无视。

李明观察着街角的那个身影。那人撑着一把旧黑伞，已经在那儿站了整整两个小时了，伞沿压得很低，看不清面容，却似乎正对着二楼这扇亮着孤灯的窗。

正当李明想伸手拉上窗帘时，钟楼方向忽然又传来一声极轻、极缓的余响——比平时的整点报时，多敲了一下。`,
      },
      {
        id: 3,
        title: "第三章：秘密",
        status: "draft",
        updatedAt: "3天前",
        content: `旧屋里的木地板发出吱呀的声响，仿佛在诉说着曾经的故事。李明蹲下身，借着台灯微弱的光晕，轻轻撬开了靠墙那块早已松动的地板。

灰尘在光束中缓缓浮沉。木槽深处，安静地躺着一只用油纸包好的泛黄笔记本，边角还残留着淡淡的焦黑痕迹。

他颤抖着手打开它，里面的钢笔字迹已经被潮气晕染得有些模糊，但那一页页密密麻麻的日期与人名，却让他瞬间脊背发凉。

这根本不是什么日记，这是一份被刻意藏匿起来的死亡记录——而翻到最后一行时，他看见了写着明天日期的空白页。`,
      },
    ],
  },
  {
    id: 2,
    title: "静谧星海",
    subtitle: "深空漫游者手记",
    author: "宇航",
    genre: "诗意科幻",
    description:
      "一艘远离太阳系四百光年的观测船，与船上唯一清醒的记录官，关于宇宙深处的孤独探索与时间哲学思考。",
    progress: "18%",
    targetWords: 45000,
    lastEdited: "2026-11-27",
    coverStyle: "indigo",
    chapters: [
      {
        id: 1,
        title: "第一章：黑暗中的光",
        status: "final",
        updatedAt: "2026-11-27",
        content: `星空浩瀚，我们不过是宇宙中的一点尘埃。

舷窗之外没有声音，也没有上下之分。恒星像被钉在黑色绒布上的银针，冷峻而永恒地俯瞰着这艘代号“守夜人”的深空观测船。

每当我写下航行日志，都会想起地球上黄昏时分飘过山谷的风。在光年尺度的沉默里，记忆是人类唯一能够抵抗熵增的微光。`,
      },
      {
        id: 2,
        title: "第二章：启航",
        status: "draft",
        updatedAt: "2026-11-25",
        content: `曲率引擎低鸣着唤醒沉睡的舰体，导航灯在陨石带边缘划出一道柔和的弧线。

飞船冲向未知的星云深处。在那里，旧星图只留下一片空白，以及前代探测仪传回的最后一段频率异常的脉冲信号。`,
      },
      {
        id: 3,
        title: "第三章：失落的文明",
        status: "draft",
        updatedAt: "2026-11-23",
        content: `我们在巨环废墟的阴影中降落，寻找着曾经辉煌文明留下的痕迹。

风沙早已抹平了高塔的棱角，但石碑深处刻下的几何星图，竟与地球两千年前的古历法惊人地重合。`,
      },
    ],
  },
  {
    id: 3,
    title: "琥珀里的时间",
    subtitle: "钟表匠与百年奇旅",
    author: "时空",
    genre: "东方奇幻",
    description:
      "一枚封存着旧日流光的松脂琥珀，将年轻的修表匠卷入跨越百年的时空褶皱。当齿轮倒转，所有的相遇都成了重逢。",
    progress: "89%",
    targetWords: 25000,
    lastEdited: "2026-11-26",
    coverStyle: "ochre",
    chapters: [
      {
        id: 1,
        title: "第一章：古老的琥珀",
        status: "final",
        updatedAt: "2026-11-26",
        content: `那枚琥珀被送进修表铺时，正值暮秋一场细雨之后。

它不过核桃大小，迎着台灯光泽却温润如蜜，仿佛真的困住了一段仍在缓慢流动的时光。仔细看去，松脂中央既非飞虫也非草叶，而是一枚极细小的黄铜摆轮。`,
      },
      {
        id: 2,
        title: "第二章：错乱的时刻",
        status: "final",
        updatedAt: "2026-11-24",
        content: `午夜十二点整，铺子里所有座钟的指针同时停顿了一瞬，随即开始逆向转动。

窗外的现代街景像水彩般在雨幕中晕散，取而代之的，是百年前灯火长明的青瓦老街与迎面飘来的桂花香。`,
      },
      {
        id: 3,
        title: "第三章：终点还是起点",
        status: "revising",
        updatedAt: "2026-11-22",
        content: `当最后一枚齿轮归位，琥珀中的微光渐渐沉寂。

他终于明白，时间从来不是一条笔直向前的河流，而是一页被人反复折起、又轻轻展平的书笺。最终，一切又回到了最初的起点。`,
      },
    ],
  },
];
