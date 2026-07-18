import type { ArticleTemplate } from "./types";

const campusFreshTemplate: ArticleTemplate = {
  id: "campus-fresh",
  name: "校园清新风",
  styles: {
    root: {
      "font-family":
        '-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
      "font-size": "16px",
      "line-height": "1.8",
      "box-sizing": "border-box",
      "max-width": "100%",
      padding: "8px 4px",
      color: "#2F463A",
    },
    title: {
      "font-size": "28px",
      "line-height": "1.35",
      "font-weight": "700",
      "letter-spacing": "1px",
      margin: "0 0 20px",
      padding: "0 0 14px",
      color: "#247A4B",
      "text-align": "center",
      "border-bottom": "2px solid #9ED7B5",
    },
    summary: {
      "font-size": "15px",
      "line-height": "1.8",
      margin: "0 0 28px",
      padding: "14px 16px",
      "background-color": "#F2FBF6",
      color: "#3F6B53",
      border: "1px solid #B8DFC9",
      "border-radius": "8px",
    },
    sectionHeading: {
      "font-size": "22px",
      "line-height": "1.45",
      "font-weight": "700",
      "letter-spacing": "0.5px",
      margin: "32px 0 18px",
      padding: "8px 14px",
      "background-color": "#4C9F70",
      color: "#FFFFFF",
      "border-radius": "8px",
    },
    subsectionHeading: {
      "font-size": "18px",
      "line-height": "1.5",
      "font-weight": "700",
      margin: "24px 0 12px",
      padding: "0 0 0 10px",
      color: "#2E8B57",
      "border-left": "4px solid #8CCFA8",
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
      color: "#247A4B",
    },
    emphasis: {
      "font-style": "italic",
      color: "#4D7B63",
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

export default campusFreshTemplate;
