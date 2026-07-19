import type { TemplateDefinition, TemplateTheme, TemplateStyleMap } from "./types";
import { articleContainer, articleSlot, sectionContainer, sectionSlot, decoration } from "./layout";

// ==========================================
// 1. 设置颜色主题规范 (受限的六组标准语义变量)
// ==========================================
const theme: TemplateTheme = {
  primary: "#307D53", // 主色调文本：深绿
  secondary: "#81C798", // 视觉骨架与点缀：亮绿
  background: "#EAF7EB", // 页面/卡片超亮底色：极浅嫩绿
  surface: "#FFFFFF", // 界面纸张底色：纯白
  text: "#4A4A4A", // 正文阅读文本区
  accent: "#FAFDFA", // 特殊区域背景：非常浅的绿白
};

// ==========================================
// 2. SVG 矢量图资产集 (仅使用干净且合规的标签路径)
// ==========================================
// 模拟原图顶部的花叶小插画
const headDecoSvg = `<path d="M12 2C7 2 3 6 3 11c0 4 3 8 9 11 6-3 9-7 9-11 0-5-4-9-9-9zm0 18a8.5 8.5 0 0 1-7-8c0-3.5 2.5-7 7-7s7 3.5 7 7a8.5 8.5 0 0 1-7 8z" fill="${theme.secondary}"/><path d="M12 5v10l3-3" fill="${theme.secondary}"/>`;
// 上双引号
const quoteOpenSvg = `<path d="M6 17h3l2-4V7H5v6h3zm10 0h3l2-4V7h-6v6h3z" fill="${theme.secondary}"/>`;
// 下双引号 (CSS 白名单不支持 transform 旋转，因此直接写入反转后的 Path)
const quoteCloseSvg = `<path d="M18 7h-3l-2 4v6h6v-6h-3zm-10 0H5l-2 4v6h6v-6H8z" fill="${theme.secondary}"/>`;
// 模拟 H2 章节标题前的回形针/书签小图标
const clipSvg = `<path d="M17 5H7a4 4 0 0 0-4 4v6a4 4 0 0 0 4 4h10a4 4 0 0 0 4-4V9a4 4 0 0 0-4-4zm-1 9H8v-2h8v2zm0-4H8V8h8v2z" fill="#FFF"/>`;

// ==========================================
// 3. 内容样式槽位 (Style Slots)
// ==========================================
const styles = (theme: TemplateTheme): TemplateStyleMap => ({
  title: {
    color: theme.primary,
    "font-size": "26px",
    "font-weight": "800",
    "text-align": "center",
    "line-height": "1.5",
    margin: "0",
    "letter-spacing": "2px",
  },
  summary: {
    color: theme.primary,
    "font-size": "15px",
    "line-height": "1.8",
    "text-align": "justify",
    "letter-spacing": "1px",
    margin: "0",
  },
  sectionHeading: {
    color: theme.surface, // 字体使用白色
    "font-size": "16px",
    "font-weight": "bold",
    margin: "0",
    "letter-spacing": "1px",
  },
  subsectionHeading: {
    color: theme.primary,
    "font-size": "15px",
    "font-weight": "bold",
    margin: "24px 0 12px",
  },
  minorHeading: {
    color: theme.text,
    "font-weight": "bold",
  },
  paragraph: {
    color: theme.text,
    "font-size": "15px",
    "line-height": "2",
    "text-align": "justify",
    "letter-spacing": "1px",
    margin: "16px 0",
  },
  blockquote: {
    "border-left": `4px solid ${theme.secondary}`,
    "background-color": theme.accent,
    padding: "12px 16px",
    margin: "16px 0",
    color: "#666",
  },
  // (新增！) 完美支持自定义 :::tip / :::note 等扩展块
  callout: {
    "background-color": theme.background,
    border: `1px solid ${theme.secondary}`,
    "border-radius": "8px",
    padding: "16px",
    margin: "20px 0",
    display: "flex",
    "flex-direction": "column",
    gap: "8px",
  },
  list: {
    margin: "16px 0",
    padding: "0 0 0 20px",
    color: theme.text,
    "font-size": "15px",
    "line-height": "2",
  },
  listItem: {
    margin: "6px 0",
  },
  strong: {
    color: theme.primary,
    "font-weight": "800",
  },
  emphasis: {
    "font-style": "italic",
    color: theme.secondary,
  },
  del: {
    "text-decoration": "line-through",
  },
  link: {
    color: theme.primary,
    "text-decoration": "none",
    "border-bottom": `1px solid ${theme.primary}`,
  },
  code: {
    "background-color": theme.accent,
    color: theme.primary,
    padding: "4px 6px",
    "border-radius": "4px",
    "font-family": "monospace",
    "font-size": "13px",
  },
  codeBlock: {
    "background-color": "#FAFAFA",
    padding: "16px",
    "border-radius": "8px",
    border: "1px solid #E4EFE6",
    "overflow-x": "auto",
    margin: "16px 0",
    "font-size": "13px",
  },
  table: {
    width: "100%",
    "border-collapse": "collapse",
    margin: "16px 0",
    "font-size": "14px",
  },
  tableHeader: {
    "background-color": theme.secondary,
    color: theme.surface,
    padding: "12px",
    border: `1px solid ${theme.secondary}`,
  },
  tableCell: {
    padding: "12px",
    border: "1px solid #E4EFE6",
    color: theme.text,
  },
  hr: {
    border: "none",
    "border-top": `1px dashed ${theme.secondary}`,
    margin: "24px 0",
  },
  image: {
    "max-width": "100%",
    height: "auto",
    "border-radius": "8px",
    display: "block",
    margin: "16px auto 8px auto", // 底部留小缝给 Caption
  },
  // (新增！) 原生分离出图片小字说明槽位
  imageCaption: {
    display: "block",
    "text-align": "center",
    "font-size": "12px",
    color: "#999999",
    margin: "0 0 16px 0",
  },
  formula: {},
});

// ==========================================
// 4. 采用类型化函数构建两层布局树 (Layout)
// ==========================================
const greenEducationDefinition = {
  theme,
  styles,
  layout: {
    article: articleContainer(
      {
        "background-color": theme.surface,
        "max-width": "100%",
        "overflow-x": "hidden",
      },
      [
        // ------------------ (a). 头部 Header ------------------
        articleContainer(
          {
            display: "flex",
            "flex-direction": "column",
            "align-items": "center", // Flex 居中使用
            gap: "16px", // Flex 原生间距
            padding: "40px 20px 30px",
            "background-color": theme.background,
            "border-radius": "0 0 20px 20px",
            margin: "0 0 20px 0",
          },
          [
            // 采用 SVG 画一个顶部的小花/树叶装饰物
            decoration({ viewBox: "0 0 24 24", width: "40", height: "40" }, headDecoSvg),
            articleSlot("title"),
          ],
          "section",
        ),

        // ------------------ (b). 引言 Summary ------------------
        articleContainer(
          { padding: "10px 24px" },
          [
            articleContainer(
              {
                display: "flex",
                "flex-direction": "column",
                gap: "10px",
                padding: "20px",
                "background-color": theme.accent,
                "border-top": `2px solid ${theme.secondary}`,
                "border-bottom": `2px solid ${theme.secondary}`,
              },
              [
                // 左上双引号（依靠外部独立 div 控制 Flex 靠左侧）
                articleContainer(
                  { display: "flex", "justify-content": "flex-start" },
                  [decoration({ viewBox: "0 0 24 24", width: "24", height: "24" }, quoteOpenSvg)],
                  "div",
                ),
                articleSlot("summary"),
                // 右下双引号（依靠外部独立 div 控制 Flex 靠右侧）
                articleContainer(
                  { display: "flex", "justify-content": "flex-end" },
                  [decoration({ viewBox: "0 0 24 24", width: "24", height: "24" }, quoteCloseSvg)],
                  "div",
                ),
              ],
              "div",
            ),
          ],
          "section",
        ),

        // ------------------ (c). 序言与章节流 ------------------
        articleContainer({ padding: "0 24px" }, [articleSlot("intro")], "section"),
        articleSlot("sections"),
      ],
      "section",
    ),

    section: sectionContainer(
      {
        margin: "30px 0 10px",
        padding: "0 24px",
      },
      [
        // ------------------ 小节标题区域（带回形针胶囊） ------------------
        sectionContainer(
          {
            display: "flex",
            "align-items": "center",
            margin: "0 0 20px 0",
          },
          [
            // 绿色底的小圆标用来装“书签/回形针” SVG
            sectionContainer(
              {
                "background-color": theme.primary,
                "border-radius": "50%",
                width: "32px",
                height: "32px",
                display: "flex",
                "align-items": "center",
                "justify-content": "center",
                margin: "0 -12px 0 0", // 用负 Margin 让右侧文本胶囊叠压上来
                // 层叠效果依靠相邻结构和负边距实现，无需额外 z-index
              },
              [decoration({ viewBox: "0 0 24 24", width: "20", height: "20" }, clipSvg)],
              "div",
            ),
            // 文字胶囊主体
            sectionContainer(
              {
                "background-color": theme.secondary,
                padding: "8px 24px 8px 20px", // 左侧留点空隙给左边压着的小圆标
                "border-radius": "24px",
                // 文字胶囊保持在自然层叠顺序中
              },
              [sectionSlot("heading")],
              "div",
            ),
          ],
          "section",
        ),
        // ------------------ 小节正文 ------------------
        sectionContainer({}, [sectionSlot("body")], "section"),
      ],
      "section",
    ),
  },
} satisfies TemplateDefinition;

export default greenEducationDefinition;
