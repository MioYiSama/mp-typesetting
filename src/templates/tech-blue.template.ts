import type { TemplateDefinition, TemplateStyleMap, TemplateTheme } from "./types";
import { articleContainer, articleSlot, decoration, sectionContainer, sectionSlot } from "./layout";

const theme: TemplateTheme = {
  primary: "#0D47A1",
  secondary: "#42A5F5",
  background: "#EEF7FF",
  surface: "#F8FCFF",
  text: "#24364B",
  accent: "#DFF1FF",
};

const headDecoSvg =
  '<circle cx="42" cy="42" r="30" fill="#B9E2FF" /><path d="M42 20l5.5 13.5L61 39l-13.5 5.5L42 58l-5.5-13.5L23 39l13.5-5.5L42 20Z" fill="#42A5F5" /><circle cx="42" cy="39" r="7" fill="#F8FCFF" />';
const sectionDecoSvg =
  '<path d="M4 12h16M12 4v16M7 7l10 10M17 7L7 17" stroke="#0D47A1" stroke-width="1.5" /><circle cx="12" cy="12" r="3" fill="#42A5F5" />';

const styles = (theme: TemplateTheme): TemplateStyleMap => ({
  title: {
    "font-size": "26px",
    "line-height": "1.35",
    "font-weight": "700",
    "letter-spacing": "1px",
    margin: "0 0 14px",
    padding: "0",
    color: theme.primary,
    "text-align": "center",
  },
  summary: {
    "font-size": "13px",
    "line-height": "1.6",
    margin: "0",
    padding: "6px 14px",
    "background-color": theme.accent,
    color: theme.primary,
    border: "0",
    "border-radius": "999px",
    "text-align": "center",
    width: "fit-content",
  },
  sectionHeading: {
    "font-size": "17px",
    "line-height": "1.4",
    "font-weight": "700",
    "letter-spacing": "0.5px",
    margin: "0",
    padding: "8px 12px",
    "background-color": theme.secondary,
    color: theme.surface,
    "border-radius": "6px",
    "text-align": "center",
  },
  subsectionHeading: {
    "font-size": "17px",
    "line-height": "1.5",
    "font-weight": "700",
    margin: "22px 0 12px",
    padding: "0 0 0 10px",
    color: theme.primary,
    "border-left": "3px solid #8CCBFA",
  },
  minorHeading: {
    "font-size": "16px",
    "line-height": "1.5",
    "font-weight": "700",
    margin: "20px 0 10px",
    padding: "0 0 0 8px",
    color: theme.primary,
    "border-left": "3px solid #8CCBFA",
  },
  paragraph: {
    "font-size": "15px",
    "line-height": "1.9",
    color: theme.text,
    "text-align": "justify",
    "text-indent": "2em",
    margin: "0 0 18px",
  },
  blockquote: {
    margin: "22px 0",
    padding: "18px 16px 12px",
    "background-color": theme.surface,
    color: "#315A7D",
    "border-left": "4px solid #8CCBFA",
  },
  list: {
    margin: "0 0 16px",
    padding: "0 0 0 1.5em",
    color: theme.text,
    "line-height": "1.85",
  },
  listItem: {
    margin: "0 0 6px",
    padding: "0",
  },
  strong: {
    "font-weight": "700",
    color: theme.primary,
  },
  emphasis: {
    "font-style": "italic",
    color: "#3C6485",
  },
  del: {
    color: "#3C6485",
    "text-decoration": "line-through",
  },
  link: {
    color: theme.primary,
    "text-decoration": "underline",
    "text-decoration-thickness": "1px",
  },
  code: {
    "font-family": '"SFMono-Regular",Consolas,"Liberation Mono",monospace',
    "font-size": "0.9em",
    "background-color": "#E5F1FF",
    color: "#124A88",
    padding: "2px 5px",
    "border-radius": "4px",
  },
  codeBlock: {
    display: "block",
    margin: "16px 0",
    padding: "14px 16px",
    "background-color": "#15324B",
    color: "#EEF6FF",
    border: "1px solid #5D94BE",
    "border-radius": "8px",
    "font-family": '"SFMono-Regular",Consolas,"Liberation Mono",monospace',
    "font-size": "14px",
    "line-height": "1.6",
    "overflow-x": "auto",
    "white-space": "pre-wrap",
    "word-break": "break-word",
  },
  table: {
    width: "100%",
    margin: "0 0 18px",
    "border-collapse": "collapse",
    "font-size": "14px",
    "word-break": "break-word",
  },
  tableHeader: {
    padding: "8px 10px",
    border: "1px solid #8CCBFA",
    "background-color": theme.accent,
    color: theme.primary,
    "font-weight": "700",
    "text-align": "left",
    "vertical-align": "top",
  },
  tableCell: {
    padding: "8px 10px",
    border: "1px solid #BEDDF2",
    color: theme.text,
    "vertical-align": "top",
  },
  hr: {
    margin: "24px 0",
    border: "0",
    "border-top": "1px solid #8CCBFA",
  },
  image: {
    display: "block",
    width: "100%",
    "max-width": "100%",
    height: "auto",
    margin: "18px auto",
    border: "2px solid #B7DDF5",
    "border-radius": "8px",
  },
  imageCaption: {
    display: "block",
    "font-size": "13px",
    "line-height": "1.5",
    "text-align": "center",
    color: "#3C6485",
    margin: "-8px 0 18px",
  },
  formula: {
    display: "inline-block",
    "font-size": "1.05em",
    "line-height": "1.5",
    "vertical-align": "middle",
    color: theme.text,
  },
  callout: {
    margin: "18px 0",
    padding: "12px 14px",
    "background-color": theme.surface,
    "border-left": "4px solid #42A5F5",
    color: "#315A7D",
    "border-radius": "8px",
  },
});

const techBlueDefinition = {
  theme,
  styles,
  layout: {
    article: articleContainer(
      {
        "font-family":
          '-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
        "font-size": "16px",
        "line-height": "1.8",
        "box-sizing": "border-box",
        "max-width": "100%",
        padding: "14px 8px",
        "background-color": theme.background,
        color: theme.text,
      },
      [
        articleContainer(
          {
            "background-color": theme.surface,
            border: "1px solid #B7DDF5",
            "border-radius": "16px",
            padding: "28px 16px 20px",
            margin: "0 0 24px",
            display: "flex",
            "flex-direction": "column",
            "align-items": "center",
            gap: "12px",
          },
          [
            decoration(
              { viewBox: "0 0 84 84", width: "84", height: "84", "aria-hidden": "true" },
              headDecoSvg,
            ),
            articleSlot("title"),
            articleSlot("summary"),
          ],
          "section",
        ),
        articleContainer(
          {
            "background-color": theme.surface,
            border: "1px solid #C7E3F5",
            "border-radius": "12px",
            padding: "22px 16px 10px",
            margin: "0 0 24px",
          },
          [articleSlot("intro")],
          "section",
        ),
        articleSlot("sections"),
      ],
      "section",
    ),
    section: sectionContainer(
      {
        "background-color": theme.surface,
        border: "1px solid #B7DDF5",
        "border-top": "6px solid #DFF1FF",
        "border-radius": "14px",
        padding: "18px 14px 2px",
        margin: "0 0 24px",
      },
      [
        sectionContainer(
          {
            display: "flex",
            "align-items": "center",
            gap: "8px",
            margin: "0 0 16px",
          },
          [
            decoration(
              { viewBox: "0 0 24 24", width: "20", height: "20", "aria-hidden": "true" },
              sectionDecoSvg,
            ),
            sectionSlot("heading"),
          ],
          "div",
        ),
        sectionContainer({}, [sectionSlot("body")], "section"),
      ],
      "section",
    ),
  },
} satisfies TemplateDefinition;

export default techBlueDefinition;
