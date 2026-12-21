/* 题库元信息与分类定义 —— 由 index.html 最先加载 */
window.QUESTION_BANK = {
  meta: {
    name: "低压电工作业理论题库",
    shortName: "电工证刷题",
    appName: "电工证刷题",
    moduleName: "电工",
    icon: "⚡",
    subtitle: "低压电工作业 · 理论题库",
    slogan: "坚持刷题，稳步拿证！",
    version: "1.0.0",
    updated: "2026-12-21",
    notice:
      "本题库依据应急管理部门公开的低压电工作业理论考试题库及现行特种作业考核要点整理，供学习练习使用，非官方发布真题；考试范围与合格标准以当地应急管理部门最新规定为准。"
  },
  categories: [
    { id: "basic", name: "电工基础", desc: "直流电路、欧姆定律、电功率、电磁感应" },
    { id: "ac", name: "交流电与三相电路", desc: "正弦交流电、三相电源、功率因数" },
    { id: "safety", name: "安全用电与防触电", desc: "安全电压、接地接零、漏电保护、屏护间距" },
    { id: "equip", name: "低压电器与保护", desc: "断路器、刀开关、熔断器、接触器、继电器" },
    { id: "light", name: "照明与线路敷设", desc: "灯具开关、插座接线、导线敷设" },
    { id: "motor", name: "电动机与变压器", desc: "异步电动机、起动控制、互感器" },
    { id: "meter", name: "电工仪表与测量", desc: "万用表、兆欧表、钳形电流表" },
    { id: "firstaid", name: "急救·防火·防雷防静电", desc: "心肺复苏、电气灭火、防雷防静电" },
    { id: "law", name: "法规与作业管理", desc: "特种作业、安全规程、工作票与操作票" }
  ],
  questions: []
};