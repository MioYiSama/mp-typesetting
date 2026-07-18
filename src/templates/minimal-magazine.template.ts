import type { ArticleTemplate } from "./types";

const minimalMagazineTemplate: ArticleTemplate = {
  id: "minimal-magazine",
  name: "简约杂志风",
  styles: {
    root: {
      "font-family":
        '-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
      "font-size": "16px",
      "line-height": "1.8",
      "box-sizing": "border-box",
      "max-width": "100%",
      padding: "8px 4px",
      color: "#2C2C2C",
    },
    title: {
      "font-size": "28px",
      "line-height": "1.35",
      "font-weight": "700",
      "letter-spacing": "1px",
      margin: "0 0 20px",
      padding: "0 0 14px",
      color: "#111111",
      "text-align": "left",
      "border-bottom": "3px solid #111111",
    },
    summary: {
      "font-size": "15px",
      "line-height": "1.8",
      margin: "0 0 28px",
      padding: "14px 16px",
      "background-color": "#F5F5F3",
      color: "#5A5A5A",
      border: "1px solid #D7D7D2",
      "border-radius": "0",
    },
    sectionHeading: {
      "font-size": "22px",
      "line-height": "1.45",
      "font-weight": "700",
      "letter-spacing": "0.5px",
      margin: "32px 0 18px",
      padding: "0 0 8px",
      color: "#111111",
      "background-color": "#FFFFFF",
      "border-bottom": "2px solid #111111",
      "border-radius": "0",
    },
    subsectionHeading: {
      "font-size": "18px",
      "line-height": "1.5",
      "font-weight": "700",
      margin: "24px 0 12px",
      padding: "0 0 0 10px",
      color: "#111111",
      "border-left": "3px solid #111111",
    },
    paragraph: {
      "font-size": "16px",
      "line-height": "1.85",
      "text-align": "justify",
      "text-indent": "2em",
      margin: "0 0 16px",
    },
    strong: {
      "font-weight": "700",
      color: "#111111",
    },
    emphasis: {
      "font-style": "italic",
      color: "#666666",
    },
    image: {
      display: "block",
      width: "auto",
      "max-width": "100%",
      height: "auto",
      margin: "20px auto",
    },
  },
};

export default minimalMagazineTemplate;
