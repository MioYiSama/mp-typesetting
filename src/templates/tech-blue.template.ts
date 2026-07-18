import type { ArticleTemplate } from "./types";

const techBlueTemplate: ArticleTemplate = {
  id: "tech-blue",
  name: "科技蓝",
  styles: {
    root: {
      "font-family":
        '-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
      "font-size": "16px",
      "line-height": "1.8",
      "box-sizing": "border-box",
      "max-width": "100%",
      padding: "8px 4px",
      color: "#24364B",
    },
    title: {
      "font-size": "28px",
      "line-height": "1.35",
      "font-weight": "700",
      "letter-spacing": "1px",
      margin: "0 0 20px",
      padding: "0 0 14px",
      color: "#0D47A1",
      "text-align": "center",
      "border-bottom": "2px solid #64B5F6",
    },
    summary: {
      "font-size": "15px",
      "line-height": "1.8",
      margin: "0 0 28px",
      padding: "14px 16px",
      "background-color": "#EEF6FF",
      color: "#315A7D",
      "border-left": "4px solid #1976D2",
      "border-radius": "0 6px 6px 0",
    },
    sectionHeading: {
      "font-size": "22px",
      "line-height": "1.45",
      "font-weight": "700",
      "letter-spacing": "0.5px",
      margin: "32px 0 18px",
      padding: "8px 14px",
      "background-color": "#1769AA",
      color: "#FFFFFF",
      "border-radius": "4px",
    },
    subsectionHeading: {
      "font-size": "18px",
      "line-height": "1.5",
      "font-weight": "700",
      margin: "24px 0 12px",
      padding: "0 0 0 10px",
      color: "#0D47A1",
      "border-left": "4px solid #42A5F5",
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
      color: "#0D47A1",
    },
    emphasis: {
      "font-style": "italic",
      color: "#3C6485",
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

export default techBlueTemplate;
