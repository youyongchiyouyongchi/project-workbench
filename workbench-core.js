(function (root) {
  'use strict';
  const SOURCE_URL = '#home';
  const SCOPES = [WB.labels.lineOne,WB.labels.day];
  const VIEWS = {
    projects: { title: '我的项目', description: '按产品线查看项目、模块和下一步。', emptyTitle: '你的项目清单，等待接入', emptyDescription: '项目明细尚未读取，负责范围待核验。取得允许读取的项目记录后，再呈现你的项目清单。', columns: ['项目', '产品与模块', '阶段与安排', '下一步'], rule: '按「产品负责人」包含已核验本人筛选，完整读取后再统计，历史项目单独核对。' },
    upcoming: { title: '近期上线', description: '按已确认的计划日期查看模块、批次及上线阻塞。', emptyTitle: '上线安排，等待日期口径确认', emptyDescription: '源「上线日期」的计划或实际含义尚未确认，近期范围也未约定，当前无法形成上线清单。', columns: ['项目', '模块与批次', '已确认计划日期', '阻塞 / 下一步'], rule: '只按已确认计划日期排序。近期天数待约定，不以源日期推断上线，不计算延期。' },
    actions: { title: '等我处理', description: '集中查看待分析、待审核、待裁决和需要补充的事项。', emptyTitle: '项目待办，等待真实关联', emptyDescription: '尚未读取项目需求和责任分工。接入准备已单独列出，暂不能判断有哪些项目事项需要你处理。', columns: ['项目 / 关联需求', '待处理事项', '责任与约定时间', '下一步'], rule: '仅引用已核实的 需求系统 与影响范围，保留人工审核和「待审核内容」，不自动改变需求状态。' },
    verification: { title: '待现场验证', description: '跟进有部署依据、尚缺现场业务验证的模块与批次。', emptyTitle: '现场验证，等待部署依据', emptyDescription: '尚未取得模块部署版本、责任人及现场证据。不能由合同范围、授权范围或研发完成记录生成验证结论。', columns: ['项目 / 模块', '批次与部署版本', '验证责任人', '证据 / 遗留项'], rule: '部署、现场验证与验收分别核对，某模块通过不等于整项目完成，需求系统 关闭也不等于现场生效。' }
  };
  const DETAIL_SECTIONS = [
    ['项目与职责', ['客户名称', '合同编号', '产品线', '产品负责人 / 本人职责', '源项目状态', '来源子表与核验时间']],
    ['模块与上线批次', ['合同模块', '授权模块 / 非标模块', '本批模块与交付批次', '源上线日期', '计划上线日期 / 确认依据', '实际部署日期 / 确认依据']],
    ['需求与适用版本', ['关联 需求系统 及核验依据', '需求影响范围 / 审核状态', '产品目标版本', '源码基座 / 分支 / 提交', '实际部署版本']],
    ['现场验证与下一步', ['现场验证人 / 时间', '现场结果 / 证据', '遗留事项 / 关闭依据', '下一步动作 / 责任人', '约定完成时间']]
  ];
  function assert(condition, message) { if (!condition) throw new Error(message); }
  function validateBundle(bundle) {
    assert(bundle?.state && Array.isArray(bundle.baseline?.projects) && Array.isArray(bundle.baseline.actions),'演示数据不完整');
    return bundle;
  }
  function getView(id) { return VIEWS[id] || VIEWS.projects; }
  function scopes(product) { return product === 'lineOne' ? [SCOPES[0]] : product === 'day' ? [SCOPES[1]] : [...SCOPES]; }
  function formatTime(value) { return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).format(new Date(value)) + '（北京时间）'; }
  function todayInShanghai(value = new Date()) { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(value); }
  function monthCells(year, month) {
    assert(Number.isInteger(year) && year >= 1900 && year <= 2200 && Number.isInteger(month) && month >= 1 && month <= 12, '月份无效');
    const offset = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
    return Array.from({ length: Math.ceil((offset + days) / 7) * 7 }, (_, i) => {
      const date = new Date(Date.UTC(year, month - 1, i - offset + 1));
      return { iso: date.toISOString().slice(0, 10), day: date.getUTCDate(), currentMonth: date.getUTCMonth() === month - 1 };
    });
  }

  const api = { SOURCE_URL, SCOPES, VIEWS, DETAIL_SECTIONS, validateBundle, getView, scopes, formatTime, todayInShanghai, monthCells };
  root.WorkbenchCore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
