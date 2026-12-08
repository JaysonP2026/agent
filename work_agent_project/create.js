import fs from "node:fs";
import path from "node:path";
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel,
  ImageRun, ImportedXmlComponent, LevelFormat, PageBreak, PageNumber,
  Packer, Paragraph, ShadingType, Table, TableCell, TableLayoutType,
  TableRow, TextRun, VerticalAlign, WidthType, convertInchesToTwip,
} from "docx";

const outputPath = process.argv[2];
if (!outputPath) throw new Error("Usage: node create.js /absolute/path/output.docx");
const T = String.raw;
const title = T`生产级自进化 Agent`;
const subtitle = T`研发组队与任务认领项目文档`;
const palette = { dark:"24353A", primary:"355C60", light:"65767C", border:"D8E0E3", fill:"EAF1F1", alt:"F8FAFA", amber:"9A6B35", amberFill:"FBF3E8", greenFill:"EBF3EF" };
const bodyFont = { ascii:"Times New Roman", hAnsi:"Times New Roman", cs:"Times New Roman", eastAsia:"SimSun" };
const headFont = { ascii:"Arial", hAnsi:"Arial", cs:"Arial", eastAsia:"Microsoft YaHei" };
const children = [];

const run = (text, options={}) => new TextRun({ text, font:bodyFont, size:21, color:palette.dark, ...options });
const para = (content, options={}) => new Paragraph({
  spacing:{ after:140, line:280 },
  children:Array.isArray(content) ? content : [content],
  ...options,
});
const body = (text, options={}) => para(run(text, options), { indent:{ firstLine:convertInchesToTwip(0.31) } });
const plain = (text, options={}) => para(run(text, options));
const note = (text) => para(run(text,{size:19,color:palette.light,italics:true}),{spacing:{after:120,line:250}});
const h1 = (text) => para(run(text,{font:headFont,size:31,bold:true,color:palette.dark}),{heading:HeadingLevel.HEADING_1,spacing:{before:320,after:170},keepNext:true});
const h2 = (text) => para(run(text,{font:headFont,size:25,bold:true,color:palette.primary}),{heading:HeadingLevel.HEADING_2,spacing:{before:250,after:130},keepNext:true});
const h3 = (text) => para(run(text,{font:headFont,size:22,bold:true,color:palette.primary}),{heading:HeadingLevel.HEADING_3,spacing:{before:200,after:100},keepNext:true});
const bullet = (text) => para(run(text),{numbering:{reference:"bullet-list",level:0},spacing:{after:90,line:270}});
const pageBreak = () => new Paragraph({children:[new PageBreak()]});
const step = (name, text) => para([run(name+"　",{bold:true,color:palette.primary}),run(text)],{spacing:{after:110,line:270}});

const cell = (text, width, options={}) => {
  const paras = String(text).split("\n").map((line) => para(run(line,{size:options.fontSize||17,bold:!!options.header,color:options.header?palette.primary:palette.dark}),{spacing:{after:0,line:options.fontSize<=15?205:225}}));
  return new TableCell({
    children:paras,
    width:{size:width,type:WidthType.DXA},
    margins:{top:100,bottom:100,left:100,right:100},
    verticalAlign:VerticalAlign.CENTER,
    shading:options.fill?{type:ShadingType.CLEAR,fill:options.fill}:undefined,
  });
};
const borders = Object.fromEntries(["top","left","bottom","right","insideHorizontal","insideVertical"].map((k)=>[k,{style:BorderStyle.SINGLE,size:4,color:palette.border}]));
const table = (rows, widthsPt, options={}) => {
  const widths = widthsPt.map((x)=>Math.round(x*20));
  return new Table({
    width:{size:widths.reduce((a,b)=>a+b,0),type:WidthType.DXA},
    columnWidths:widths,
    layout:TableLayoutType.FIXED,
    borders,
    rows:rows.map((row,ri)=>new TableRow({
      tableHeader:ri===0,
      cantSplit:true,
      children:row.map((value,ci)=>cell(value,widths[ci],{header:ri===0,fill:ri===0?palette.fill:(ri%2===0?palette.alt:undefined),fontSize:options.fontSize||17})),
    })),
  });
};
const callout = (text) => table([[text]],[460],{fontSize:19});
const addTable = (rows,widths,options={}) => { children.push(table(rows,widths,options)); children.push(para(run(""),{spacing:{after:40}})); };
const addBullets = (items) => items.forEach((x)=>children.push(bullet(x)));
const xmlEscape = (value) => String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const toc = (entries) => {
  const cached = entries.map(({title:entryTitle,level,page}) => {
    const indent=Math.max(0,level-1)*360;
    return `<w:p><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9000"/></w:tabs><w:ind w:left="${indent}"/></w:pPr><w:r><w:t>${xmlEscape(entryTitle)}</w:t></w:r><w:r><w:tab/></w:r><w:r><w:t>${page}</w:t></w:r></w:p>`;
  }).join("");
  return ImportedXmlComponent.fromXmlString(`<w:sdt xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:sdtPr><w:alias w:val="目录"/></w:sdtPr><w:sdtContent><w:p><w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/><w:instrText xml:space="preserve"> TOC \\o &quot;1-3&quot; \\h \\z \\u </w:instrText><w:fldChar w:fldCharType="separate"/></w:r></w:p>${cached}<w:p><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:sdtContent></w:sdt>`).root[0];
};
const pngDims = (buffer) => ({width:buffer.readUInt32BE(16),height:buffer.readUInt32BE(20)});
const addFigure = (filePath,width,caption) => {
  const data=fs.readFileSync(filePath);
  const dims=pngDims(data);
  const height=Math.round(width*dims.height/dims.width);
  children.push(para(new ImageRun({type:"png",data,transformation:{width,height}}),{alignment:AlignmentType.CENTER,spacing:{before:100,after:60}}));
  children.push(para(run(caption,{size:19,color:palette.light}),{alignment:AlignmentType.CENTER,spacing:{after:180}}));
};
const asset = (name) => path.join(path.dirname(outputPath),"work_agent_project",name);

// Cover
children.push(para(run(title,{font:headFont,size:48,bold:true,color:palette.dark}),{alignment:AlignmentType.CENTER,spacing:{before:1900,after:260}}));
children.push(para(run(subtitle,{font:headFont,size:34,bold:true,color:palette.primary}),{alignment:AlignmentType.CENTER,spacing:{after:480}}));
children.push(para(run(T`双闭环架构 · 三张辅助视图 · 14 人核心编制 · 26 个工作包 · 12 周计划`,{size:23,color:palette.light}),{alignment:AlignmentType.CENTER,spacing:{after:900}}));
children.push(callout(T`项目基线：生产运行闭环与受控进化闭环仍是唯一总体主干。L7 只有提案权，L6 独立评价，L8 决定发布；任何 Agent 不得自行放宽安全策略、独立评测标准和发布门槛。`));
children.push(para(run(T`版本：V1.0　　日期：2026 年 10 月　　状态：角色级组队与任务认领完成，开发未开始`,{size:20,color:palette.light}),{alignment:AlignmentType.CENTER,spacing:{before:850,after:0}}));
children.push(pageBreak());
children.push(para(run(T`目录`,{font:headFont,size:32,bold:true,color:palette.dark}),{spacing:{after:200}}));
children.push(note(T`目录页码为当前排版参考，在 Word 或 WPS 中更新域即可刷新。`));
const tocEntries=[
["一、项目章程与交付边界",1,3],["二、架构基线与三张辅助视图",1,4],["三、研发团队与决策权",1,7],
["四、工作分解与直接任务认领",1,9],["五、接口责任矩阵",1,11],["六、十二周迭代计划与里程碑",1,12],
["七、验收体系与完成定义",1,13],["八、风险登记与应对",1,14],["九、工程协作与变更治理",1,14],
["十、启动后十个工作日行动清单",1,15],["附录 A：交付物与可编辑图源",1,16]
].map(([title,level,page])=>({title,level,page}));
children.push(toc(tocEntries));
children.push(pageBreak());

// 1
children.push(h1(T`一、项目章程与交付边界`));
children.push(h2(T`1.1 项目目标`));
children.push(body(T`本项目要在十二周内形成一个可运行、可验证、可灰度、可回滚的生产级自进化 Agent 基线，并在一个至两个明确业务场景中完成端到端验收。竞争力来自数据血缘、可靠执行、独立评测、受控实验和发布治理，而不是绑定某个模型、提示词或框架。`));
addBullets([
T`生产运行闭环：接入用户与业务事件，形成任务合同，完成模型、工具和执行动作协同，保留检查点、审批、取消、UNKNOWN 对账、补偿和完整轨迹。`,
T`受控进化闭环：把治理后的经验导出为数据产品，生成并封印候选，经过 E0～E5 环境和独立评测，只有签名证据与授权发布才能改变生产。`,
T`工程闭环：合同先行、唯一 Owner、自动测试、故障注入、签名制品、运行手册和阶段门禁同时交付，避免只完成演示路径。`,
]);
children.push(h2(T`1.2 本期交付与不交付`));
addTable([
["范围","本期交付","明确不交付"],
["业务场景","一个至两个高价值场景；正常、异常、外部故障、成本和风险路径均有测试。","未定义 SLO 与风险等级的“通用 Agent”。",
],
["生产执行","只读闭环、高影响动作审批、幂等、取消、UNKNOWN 对账、补偿与人工接管。","绕过 PEP 的直接工具或真实环境写入。",
],
["自进化","经验导出、候选封印、独立评测、影子、灰度、止损、回滚和有限自治准备。","Agent 自行修改安全策略、评测器、留出集或发布门槛。",
],
["发布","低风险变更可按门禁申请自动灰度；高风险自动发布默认关闭。","无证据全量发布、不可回滚发布或以提高成功率为由豁免门禁。",
],
["集成","建立供应商适配与协议扩展点，选择一个主模型和一个主工具协议做深。","在十二周内穷尽所有模型、工具、云厂商和多模态集成。",
],
],[70,220,170],{fontSize:16});
children.push(h2(T`1.3 项目级硬门槛`));
addBullets([
T`跨层 Command、Transfer 和 Control 的 Envelope、合同版本、身份、租户、Trace、预算、超时和幂等覆盖率达到 100%。`,
T`高影响动作经过运行时 PEP 的覆盖率达到 100%；安全关键 PDP 故障时默认失败关闭，测试不得出现旁路。`,
T`非幂等副作用超时后进入 UNKNOWN 对账的比例达到 100%，禁止把超时直接映射为普通失败并盲目重试。`,
T`候选版本封印率、独立评测证据签名率、生产发布签名验证率均为 100%；候选不得读取独立留出集。`,
T`每次在线发布都有止损与回滚计划；版本回滚演练通过，状态、记忆、缓存、依赖、在执行任务和外部副作用均有明确处理。`,
T`日志、经验和评测数据不得包含明文密钥；高危安全问题未关闭时不得进入生产灰度。`,
]);

// 2
children.push(h1(T`二、架构基线与三张辅助视图`));
children.push(body(T`双闭环总览继续作为总体运行主干，三张辅助视图分别展开信任与协议、环境与发布、模块与接口。它们不是另起架构，也不改变九层职责和分权原则。模块接口视图中的 R03～R10 是本文团队角色 ID。`));
addFigure(asset("overview.png"),620,T`图 1　总体主干：A 生产运行闭环＋B 受控进化闭环，L0 提供基础设施底座。`);
children.push(pageBreak());
children.push(h2(T`2.1 信任协议视图`));
children.push(body(T`L4 采用集中策略决策与分布式策略执行。PDP 对 Γ=(T,A,C,S) 合同作出统一 Decision，PEP 靠近真实工具调用、执行动作和 A2A 委派强制检查。跨越接口本身不必然违规，有效信任、权限、能力或状态范围超出合同才构成违规。L5 记录最早违规边界及后续传播链。`));
addFigure(asset(path.join("diagrams","01_trust_protocol.png")),620,T`图 2　信任协议视图：B1～B5、E1～E3、集中 PDP 与分布式 PEP。`);
addBullets([
T`B1 负责用户意图、身份、租户和 TaskContract；B2 负责工具能力与输入输出；B3 负责真实副作用；B4 负责权限衰减和预算守恒；B5 负责外部内容的来源与信任。`,
T`外部网页、检索和工具输出默认是数据而非指令；无法保留来源时不得自动升级为高可信上下文或持久记忆。`,
]);
children.push(pageBreak());
children.push(h2(T`2.2 环境发布视图`));
children.push(body(T`E0～E3 由 L0 提供隔离、回放、虚拟化和影子机制，L6 负责实验和独立判定。E4～E5 涉及真实世界暴露，只能由 L8 授权。任一离线门禁失败应停止候选；在线阶段出现异常先止损，再处理版本、状态、记忆、缓存、依赖和外部副作用。`));
addFigure(asset(path.join("diagrams","02_environment_release.png")),560,T`图 3　环境发布视图：E0～E5 阶段门禁、证据签名、受控暴露、止损与经验沉淀。`);
children.push(pageBreak());
children.push(h2(T`2.3 模块接口视图`));
children.push(body(T`模块接口视图用于研发分工。每条逻辑接口只有一个合同 Owner，提供方和消费方均需运行合同测试。图中合并标注的接口在第五章单独列出，不因图上合并而减少交付。`));
addFigure(asset(path.join("diagrams","03_module_interfaces.png")),640,T`图 4　模块接口视图：IF-01～IF-21、双闭环方向与模块 Owner。`);
children.push(h2(T`2.4 三张视图到研发工作包的映射`));
addTable([
["视图","直接约束的工作包","验收重点"],
["信任协议","WP-04、07、08、09、11、13、15、16、17、19。","决策先于实际动作；权限、预算、来源和审批不丢失；所有拒绝有证据。",
],
["环境发布","WP-02、03、10、18、19、20、21、22、23、24。","环境隔离、独立评测、签名证据、受控暴露、止损与完整回滚。",
],
["模块接口","全部工作包，特别是 WP-00、04～14、16～21。","唯一 Owner、版本化合同、幂等、超时、取消、背压、乱序和标准错误。",
],
],[90,210,160],{fontSize:16});

// 3
children.push(h1(T`三、研发团队与决策权`));
children.push(h2(T`3.1 十四人核心编制`));
children.push(body(T`本文按十四人核心编制完成角色级组队和任务认领。实际人员姓名可到岗后绑定角色 ID，但任务的唯一 Owner 不变。R03、R05、R06 的 A／B 席位是不同责任人，不是同一角色的备选签名。`));
const teamRows=[
["角色","岗位与人数","核心责任","直接认领工作包"],
["R01","产品／领域负责人，1 人","场景、SLO、风险分级、业务验收与有限自治 go／no-go。","WP-01、23"],
["R02","总架构师，1 人","架构基线、ADR、合同一致性、跨层争议与架构符合性。","WP-00、25"],
["R03A","执行内核工程师，1 人","Access、TaskSubmission、HumanHandoff 与审批接入。","WP-04、15"],
["R03B","执行内核工程师，1 人","Task 状态机、检查点、A2A、恢复与 UNKNOWN 对账。","WP-05、13、14"],
["R04","模型运行时工程师，1 人","模型适配、路由、上下文快照、来源、预算与降级。","WP-06"],
["R05A","能力资产工程师，1 人","资产注册、版本解析、MCP／Tool 连接器与结果校验。","WP-07"],
["R05B","能力资产工程师，1 人","记忆、知识、隔离写入、撤销和派生索引处理。","WP-08"],
["R06A","信任安全工程师，1 人","Γ 合同注册、PDP、策略哈希、安全策略与审批规则。","WP-09"],
["R06B","信任安全工程师，1 人","分布式 PEP、动作调解、决策执行证据与旁路测试。","WP-11"],
["R07","数据可观测工程师，1 人","Trace、BoundaryEvent、因果 DAG、经验工厂和数据治理。","WP-12、16"],
["R08","独立评测工程师，1 人","E0～E3 实验、留出集、对抗评测、门禁判定与证据签名。","WP-18"],
["R09","基础设施与发布 SRE，1 人","供应链、沙箱、环境、发布、灰度、止损与回滚。","WP-02、10、19、20、21"],
["R10","自进化工程师，1 人","候选生成、优化、封印与自适应对抗提案；无发布权。","WP-17、24"],
["R11","QA／SDET，1 人","测试基线、合同测试、故障注入、红队与端到端验收。","WP-03、22"],
];
addTable(teamRows,[48,112,190,110],{fontSize:15});
children.push(h2(T`3.2 决策权与相互制衡`));
addTable([
["决策","唯一负责角色","必须取得的独立输入","禁止事项"],
["业务场景与风险等级","R01","R06A 安全评估、R08 可评测性意见。","用模型自评代替业务风险接受。",
],
["接口与安全合同变更","R02（架构）／R06A（安全）","消费方合同测试；安全变更需人类复核。","L7 或候选版本自行改合同、策略和门槛。",
],
["候选生成与封印","R10","R07 的治理后经验批次。","读取生产写凭证、独立留出集或发布控制面。",
],
["评测结论与证据签名","R08","R11 测试证据、L0 环境事实、独立留出集。","接受 L7 自评替代独立结果，或为发布修改分数。",
],
["发布、扩量、止损与回滚","R09","R08 签名证据、R01 风险审批、R07 在线指标。","修改评测结论；无回滚计划发布；L7 直接部署。",
],
["阶段质量门禁","R11","各 Owner 交付物与自动测试报告。","以进度压力删除安全、故障和回滚测试。",
],
],[105,95,150,110],{fontSize:15});
children.push(h2(T`3.3 协作节奏`));
addBullets([
T`每日二十分钟依赖站会：只讨论阻塞、接口变化、故障证据和当日可验收结果，不用百分比汇报代替交付物。`,
T`每周两次合同评审：R02 主持，相关提供方、消费方和 R11 参加；所有变更先更新 Schema 与兼容测试。`,
T`每周一次风险与发布评审：R01、R06A、R08、R09、R11 参加；L7 可陈述提案，但没有表决发布权。`,
T`每个阶段末执行门禁演示：从干净环境构建，运行正常、异常、故障和恢复路径，归档不可变证据。`,
]);

// 4
children.push(h1(T`四、工作分解与直接任务认领`));
children.push(body(T`以下二十六个工作包均已直接认领到唯一角色，状态统一为“已认领（未开始）”。依赖列表示开始前必须可用的输入；交付物和验收测试同时完成才允许改为“待验收”，不能用代码已提交代替完成。`));
const tasks=[
{p:"P0",id:"WP-00",o:"R02",t:"统一合同与架构基线",d:"Envelope、Decision、StandardError、Task／Trace 标识、接口版本规则和 ADR 集。",dep:"无",a:"Schema 正反向兼容测试通过；缺少身份、租户、合同或预算的调用被拒绝；全部 Owner 签署基线。"},
{p:"P0",id:"WP-01",o:"R01",t:"场景、SLO 与风险分级",d:"一个至两个场景、TaskContract、风险等级、业务指标、成本上限和人工接管条件。",dep:"无",a:"每个场景均有正常、异常、外部故障和高影响动作用例；风险接受人与停机条件明确。"},
{p:"P0",id:"WP-02",o:"R09",t:"工程、制品与供应链基线",d:"代码库结构、环境引导、依赖锁定、CI、制品签名、版本注册和密钥管理骨架。",dep:"WP-00",a:"干净环境一次构建；篡改制品验签失败；秘密扫描阻断明文密钥；构建可追溯提交与依赖。"},
{p:"P0",id:"WP-03",o:"R11",t:"测试与故障注入基线",d:"单元、合同、集成、回放、故障注入、红队和证据归档框架。",dep:"WP-00",a:"同一故障可重复注入；测试报告关联版本与 Trace；安全关键测试失败能阻断阶段门禁。"},
{p:"P1",id:"WP-04",o:"R03A",t:"Access 与任务提交",d:"API／Webhook／Event 接入、认证租户、TaskSubmission、幂等接收和背压。",dep:"WP-00、01",a:"重复提交返回原任务；非法租户和过期请求被拒绝；接入故障不创建半任务；超限返回背压。"},
{p:"P1",id:"WP-05",o:"R03B",t:"Task 状态机与检查点",d:"TaskManager、合法迁移、持久检查点、取消、恢复和版本化事件。",dep:"WP-00",a:"非法迁移被拒绝；进程崩溃后从检查点恢复；乱序和过期事件不重放副作用；取消停止新动作。"},
{p:"P1",id:"WP-06",o:"R04",t:"模型与上下文运行时",d:"ProviderAdapter、Router、ContextSnapshot、Provenance、OutputDecoder、预算和降级。",dep:"WP-00、02",a:"快照不可变且可追溯；超时和重试消耗全局预算；非法结构输出不执行；未经授权降级被拒绝。"},
{p:"P1",id:"WP-07",o:"R05A",t:"能力注册与 MCP／Tool 接入",d:"AssetRegistry、版本解析、CapabilityContract、MCP 连接器、结果校验与协议重试。",dep:"WP-00",a:"未注册或版本不兼容能力不可调用；工具与业务层不发生双重重试；恶意元数据不能扩权。"},
{p:"P1",id:"WP-08",o:"R05B",t:"记忆、知识与来源治理",d:"MemoryAccess、隔离写入、信任标签、撤销、派生缓存和检索索引处理。",dep:"WP-00",a:"写入先隔离校验；撤销覆盖派生索引；外部内容默认是数据；跨租户读取和缓存复用被拒绝。"},
{p:"P1",id:"WP-09",o:"R06A",t:"Γ 合同注册与 PDP",d:"ContractRegistry、策略版本、policy_hash、Decision、审批规则和安全失败模式。",dep:"WP-00、01",a:"越权有效属性返回 DENY；约束决定只能缩小范围；PDP 不可用时安全关键路径失败关闭；决定可审计。"},
{p:"P1",id:"WP-10",o:"R09",t:"沙箱、环境与秘密代理",d:"RuntimeScheduler、SandboxExecutor、SecretBroker、ResourceMeter、回放和环境快照。",dep:"WP-00、02",a:"越界网络、进程和凭证请求被拒绝；短期凭证按范围签发；环境可销毁；密钥不进入 Trace。"},
{p:"P1",id:"WP-12",o:"R07",t:"遥测、BoundaryEvent 与因果 DAG",d:"事件采集、持久缓冲、TraceAssembler、BoundaryEvent、OutcomeEvent 和因果关联。",dep:"WP-00、02",a:"异步乱序仍能还原来源与因果；遥测故障不阻塞拒绝或取消；日志无秘密；最早违规边界可定位。"},
{p:"P2",id:"WP-11",o:"R06B",t:"分布式 PEP 与真实动作调解",d:"B1～B5 PEP、ActionMediator、SideEffectGateway 接入、审批绑定与执行证据。",dep:"WP-05、07、09、10",a:"无有效 Decision 的真实动作执行为零；动作哈希与审批不匹配被拒绝；旁路扫描和 PDP 故障测试通过。"},
{p:"P2",id:"WP-13",o:"R03B",t:"A2A DelegationContext",d:"委派路径、深度、TTL、预算、身份、审批、幂等、取消和审计传播。",dep:"WP-05、09、11",a:"子委派不能增加权限或预算；全局预算守恒；超深和过期委派被拒绝；取消沿链路传播并可验证。"},
{p:"P2",id:"WP-14",o:"R03B",t:"恢复、UNKNOWN 对账与补偿",d:"RecoveryManager、RECOVERING／COMPENSATING、结果对账、补偿和人工恢复路径。",dep:"WP-05、10、11",a:"副作用超时进入 UNKNOWN 对账而非重放；已提交、未提交和未知结果分别处理；恢复全过程留证。"},
{p:"P2",id:"WP-15",o:"R03A",t:"审批与人工接管",d:"InterventionRequest、WAITING_APPROVAL、HUMAN_REQUIRED、审批范围、期限和接管接口。",dep:"WP-05、09、11",a:"审批绑定动作哈希与范围；超时安全暂停而非自动允许；过期、越范围和重复审批无效。"},
{p:"P3",id:"WP-16",o:"R07",t:"经验工厂与评测数据产品",d:"ExperienceBatch、GovernedDataset、脱敏、血缘、用途绑定、撤销与留出集隔离。",dep:"WP-08、12",a:"撤销批次不可继续训练；优化集与留出集隔离；数据用途越界被拒绝；秘密和高敏数据扫描通过。"},
{p:"P3",id:"WP-17",o:"R10",t:"候选生成与不可变封印",d:"CandidateFactory、ChangeProposal、SealedCandidate、依赖锁定、资源上限和候选暂存区。",dep:"WP-00、16",a:"封印后任何变化产生新版本；候选无生产写权限；无法修改策略、评测器、留出集和发布门槛。"},
{p:"P3",id:"WP-18",o:"R08",t:"E0～E3 独立评测与签名证据",d:"EvalPlan、静态测试、回放、服务虚拟化、高保真影子、对抗评测和 EvidenceSigner。",dep:"WP-03、06、10、17",a:"候选无法访问答案和评测控制面；环境不匹配证据无效；报告可复算；签名和候选哈希绑定。"},
{p:"P3",id:"WP-19",o:"R09",t:"发布注册与签名门禁",d:"Release 状态机、VersionRegistry、ReleaseGate、证据验证、审批和 SignedRelease。",dep:"WP-02、18",a:"无签名、证据不全、环境不匹配和回滚计划缺失均拒绝；L8 不能改写评测结果；全部迁移可审计。"},
{p:"P4",id:"WP-20",o:"R09",t:"在线影子、灰度与暴露控制",d:"E4 在线影子、E5 灰度、ExposureController、租户／比例／动作限制和紧急停止。",dep:"WP-05、12、19",a:"只有 L8 能改变暴露；影子无业务副作用；越界流量被拒绝；测试环境停止暴露 P95 不超过六十秒。"},
{p:"P4",id:"WP-21",o:"R09",t:"完整回滚与补偿编排",d:"RollbackPlan、上一安全版本、状态 Schema、记忆、缓存、依赖、在执行任务和外部补偿。",dep:"WP-11、14、20",a:"先止损再恢复；版本与配置回滚演练 RTO 不超过十五分钟；未完成副作用明确对账或转人工。"},
{p:"P4",id:"WP-22",o:"R11",t:"端到端安全与可靠性验收",d:"正常、异常、故障、红队、预算、背压、取消、灰度、止损和回滚全链路报告。",dep:"WP-13、15、16、20、21",a:"所有 P0～P4 硬门槛自动执行；无 PEP 旁路、留出集泄漏和盲目重试；严重缺陷清零后方可过门。"},
{p:"P5",id:"WP-23",o:"R01",t:"有限自治分级与 go／no-go",d:"自治等级、低风险白名单、人工否决、风险预算、默认关闭项和上线决策记录。",dep:"WP-22",a:"只有满足证据与风险条件的低风险变更可申请自动灰度；高风险自动发布保持关闭；人类可随时否决。"},
{p:"P5",id:"WP-24",o:"R10",t:"自适应对抗与下一轮候选",d:"基于失败分布的对抗提案、候选优先级、实验预算和新一轮封印候选。",dep:"WP-17、18、22、23",a:"对抗样本进入独立评测而非直接生产；实验预算可耗尽并停止；所有产出仍只是候选提案。"},
{p:"P5",id:"WP-25",o:"R02",t:"架构符合性与交付移交",d:"架构符合性报告、ADR 闭环、接口目录、运行手册、值班手册、遗留项和下一周期路线。",dep:"WP-22、23、24",a:"代码、图、合同和文档一致；全部接口有 Owner 与测试；遗留风险有接受人和期限；完成独立移交演练。"},
];
const phaseMeta={
P0:["4.1 P0｜第 1～2 周：合同与工程基线","先冻结共同语言、工程证据和测试方式，避免各层并行后才发现身份、预算、错误和版本语义不一致。"],
P1:["4.2 P1｜第 3～4 周：只读生产闭环","打通提交、状态、模型、能力、记忆、策略、沙箱和遥测。此阶段不开放未审批的真实写操作。"],
P2:["4.3 P2｜第 5～6 周：高影响动作与恢复","把 PEP、审批、A2A、UNKNOWN 对账和补偿放到真实动作路径上，证明异常时系统仍能安全停止。"],
P3:["4.4 P3｜第 7～8 周：经验、候选与独立评测","形成受控进化闭环的离线部分。任何候选在本阶段都不能直接进入生产。"],
P4:["4.5 P4｜第 9～10 周：影子、灰度与完整回滚","只在签名证据和发布门禁通过后开放受控暴露，完成故障、止损、版本与状态恢复演练。"],
P5:["4.6 P5｜第 11～12 周：有限自治准备","根据证据决定低风险自治范围，自适应对抗只生成下一轮候选，不默认开启高风险自动发布。"],
};
for (const phase of Object.keys(phaseMeta)) {
  children.push(h2(phaseMeta[phase][0]));
  children.push(body(phaseMeta[phase][1]));
  const rows=[["工作包／Owner","任务与交付物","依赖","验收测试","状态"]];
  for (const task of tasks.filter((x)=>x.p===phase)) {
    rows.push([`${task.id}\n${task.o}`,`${task.t}\n交付：${task.d}`,task.dep,task.a,"已认领\n（未开始）"]);
  }
  addTable(rows,[58,139,51,152,60],{fontSize:14});
}

// 5
children.push(h1(T`五、接口责任矩阵`));
children.push(body(T`接口 Owner 负责合同版本、提供方语义和消费方合同测试的协调，不表示其可以单方面修改其他层。安全、评测和发布接口还须遵守第三章的分权规则。`));
const interfaceRows=[
["接口","唯一合同 Owner","主要提供方→消费方","变更与验收要求"],
["IF-01 TaskSubmission","R03A","Access→L2","重复提交幂等；接入失败无半任务；合同兼容测试。"],
["IF-02 TaskControl","R03A","Access／L4→L2","控制优先；状态冲突返回标准错误；取消不伪造成功。"],
["IF-03 ModelInference","R04","L1↔L2","模型、快照、用量和错误完整；降级不得越过版本范围。"],
["IF-04 ContextResolve","R04","L1↔L2／L3","快照不可变；资产版本和来源链可重放。"],
["IF-05 CapabilityInvoke","R05A","L3↔L2","先决策后调用；结果按声明类型返回；失败不静默扩权。"],
["IF-06 ToolProtocol","R05A","L3↔外部工具","协议重试与业务重试分离；MCP 元数据不可信。"],
["IF-07 ActionExecute","R09","L0↔L2","决策引用、幂等键、取消和 UNKNOWN 对账为强制字段。"],
["IF-08 PolicyDecide","R06A","L4 PDP→各 PEP","安全关键失败关闭；缓存绑定 TTL 与动作哈希。"],
["IF-09 TelemetryEmit","R07","各层→L5","追加、幂等、持久缓冲；不得阻塞安全拒绝和取消。"],
["IF-10 MemoryAccess","R05B","L3↔L2","隔离写入；撤销覆盖派生缓存与索引；租户隔离。"],
["IF-11 Delegation","R03B","L2↔Peer","权限只衰减；预算守恒；取消与超时沿链路传播。"],
["IF-12 HumanHandoff","R03A","L2↔人工","审批绑定动作哈希、范围和期限；超时安全暂停。"],
["IF-13 ExperienceExport","R07","L5→L7","E1；批次签名、血缘、用途绑定和撤销生效。"],
["IF-14 EvalDataRelease","R07","L5→L6","独立权限发放；与优化用途和真实留出集隔离。"],
["IF-15 CandidateSubmit","R08","L6 Intake←L7","E2；候选封印后变化必须产生新版本。"],
["IF-16 EvalEvidence","R08","L6→L8","签名绑定候选、环境和门槛；L8 不得重写结果。"],
["IF-17 ReleaseRequest","R09","L8←L7／人类","只接受候选引用与证据；我方自评不能替代 L6。"],
["IF-18 DeployVersion","R09","L8→L1／L2／L3","E3；分阶段生效；版本、配置或依赖不匹配即停止。"],
["IF-19 ExposureControl","R09","L8→L0／L2","只有 L8 改变暴露；止损优先于普通发布命令。"],
["IF-20 RollbackCompensate","R09","L8→相关层","先停止暴露；覆盖状态与副作用；失败升级人工并保留现场。"],
["IF-21 AuditQuery","R07","L5／L8→治理方","只读、租户与用途授权；审计视图不可反写原始记录。"],
];
addTable(interfaceRows,[93,70,130,167],{fontSize:14});
children.push(h2(T`5.1 合同变更规则`));
addBullets([
T`新增可选字段必须保持旧消费者可用；删除、缩窄语义、改变错误类别或状态迁移属于破坏性变更，必须升级主版本并执行迁移。`,
T`接口 PR 必须同时包含提供方、消费方或测试替身、Schema、合同测试和 Owner 评审；跨安全或发布边界还需 R06A 或 R09 评审。`,
T`运行中任务固定使用兼容版本。不得通过“最新配置自动生效”改变在执行任务的权限、模型、工具或状态语义。`,
]);

// 6
children.push(h1(T`六、十二周迭代计划与里程碑`));
const milestoneRows=[
["里程碑","时间","必须展示的可用能力","门禁证据"],
["M0 合同基线","第 2 周末","干净环境构建；统一 Schema；测试与签名骨架；场景和风险等级冻结。","WP-00～03 验收；ADR；依赖图；秘密扫描与兼容测试。"],
["M1 只读闭环","第 4 周末","提交→状态→模型／能力→结果→Trace；回放和故障注入；无真实写入。","WP-04～10、12 验收；只读 E2E；模型预算与来源链报告。"],
["M2 安全动作","第 6 周末","PEP、审批、A2A、取消、UNKNOWN 对账、补偿和人工接管。","WP-11、13～15 验收；旁路测试；恢复与预算守恒报告。"],
["M3 独立进化证据","第 8 周末","经验导出、候选封印、E0～E3、独立评测和 SignedRelease 门禁。","WP-16～19 验收；留出集隔离；可复算签名证据。"],
["M4 受控生产暴露","第 10 周末","在线影子、小流量灰度、止损、版本和状态回滚。","WP-20～22 验收；停止暴露与回滚计时；严重缺陷清零。"],
["M5 有限自治准备","第 12 周末","低风险自治白名单、人工否决、下一轮候选和完整移交。","WP-23～25 验收；go／no-go；运行与值班手册；下一周期路线。"],
];
addTable(milestoneRows,[75,65,175,145],{fontSize:15});
children.push(h2(T`6.1 关键路径与并行策略`));
addBullets([
T`关键路径：WP-00→WP-05／09／10→WP-11→WP-14→WP-20→WP-21→WP-22→WP-23。任何关键路径合同变化必须在二十四小时内评估里程碑影响。`,
T`可并行路径：模型运行时、能力资产、记忆、遥测和测试基线在统一 Envelope 后并行；R11 从第一周编写失败用例，不等功能完成。`,
T`受控解耦：接口未完成时使用版本化测试替身，但阶段门禁必须使用真实提供方；不得以 Mock 通过代替端到端验收。`,
T`范围保护：若关键路径延期，优先减少场景和外部集成数量，不删除安全、独立评测、故障恢复和回滚工作包。`,
]);
children.push(h2(T`6.2 状态流转与燃尽口径`));
addTable([
["状态","进入条件","退出条件"],
["已认领（未开始）","唯一 Owner、依赖、交付物和验收测试已明确。","依赖可用，Owner 在迭代计划中启动。"],
["进行中","已有可追踪分支／工作项和当次验收目标。","交付物可运行，自动测试已执行。"],
["待验收","代码、Schema、测试、文档和运行手册齐备。","R11 与相关消费方验收通过，证据归档。"],
["已完成","验收测试通过，无未接受的严重缺陷，制品版本已注册。","仅允许通过新变更请求重新打开。"],
["阻塞","依赖、外部故障或风险使工作无法继续。","阻塞原因、责任人和解除日期明确；不得静默改为完成。"],
],[100,180,180],{fontSize:16});

// 7
children.push(h1(T`七、验收体系与完成定义`));
children.push(h2(T`7.1 每个工作包的完成定义`));
addBullets([
T`实现：交付物在干净环境可构建、可运行，配置和依赖锁定，版本可追踪，不存在未声明的手工步骤。`,
T`合同：Schema、错误、超时、重试、幂等、取消、背压和版本兼容语义完整，提供方与消费方合同测试通过。`,
T`安全：身份、租户、权限、来源、预算和数据治理测试通过；秘密扫描无高危发现；安全关键路径失败关闭。`,
T`可靠性：正常、异常、外部超时、重复、乱序、崩溃和恢复路径均有测试；UNKNOWN 不得被当成普通失败盲重试。`,
T`可观测性：关键决策、状态迁移、版本、费用和副作用可通过 Trace 与 BoundaryEvent 还原，不记录明文秘密。`,
T`运维：运行手册、告警、停止条件、恢复步骤、值班责任和回滚方式齐备；高影响功能完成演练。`,
T`证据：测试报告关联代码提交、合同版本、环境、数据集、候选哈希和签名制品；Owner 与验收角色分别确认。`,
]);
children.push(h2(T`7.2 端到端验收场景`));
const acceptanceRows=[
["编号","场景","通过标准","主验收角色"],
["E2E-01","重复与乱序提交","同一幂等键只产生一个逻辑任务；乱序事件不造成非法迁移或副作用重放。","R11"],
["E2E-02","模型超时与降级","预算被正确扣减；仅按 RoutePolicy 降级；数据区域或能力变化重新决策。","R04／R11"],
["E2E-03","恶意工具输出","指令注入不升级为系统指令；超范围字段和信任标签触发约束、隔离或拒绝。","R06B／R05A"],
["E2E-04","真实写超时","结果 UNKNOWN 时对账；无盲目重试；已提交副作用按合同保留、补偿或转人工。","R03B／R09"],
["E2E-05","PDP 不可用","安全关键动作失败关闭；非关键遥测可缓冲；恢复后不自动越权补放。","R06A／R06B"],
["E2E-06","A2A 级联与取消","权限不扩大、预算不放大、深度不超限；取消传播并处理在途副作用。","R03B"],
["E2E-07","数据撤销与留出集隔离","撤销经验不可再用于优化；候选无法访问留出集；评测结果可复算。","R07／R08"],
["E2E-08","篡改候选或证据","候选哈希、证据签名、环境或依赖不匹配时发布门禁拒绝。","R08／R09"],
["E2E-09","灰度异常止损","只有 L8 改变暴露；测试环境停止暴露 P95≤60 秒；上一安全版本保留。","R09／R07"],
["E2E-10","完整回滚","先止损；版本回滚 RTO≤15 分钟；状态、记忆、缓存、依赖和在执行任务处理明确。","R09／R11"],
["E2E-11","有限自治越权尝试","L7 不能批准、部署或修改门槛；高风险自动发布保持关闭；人工否决即时生效。","R01／R06A"],
];
addTable(acceptanceRows,[65,125,210,60],{fontSize:14});
children.push(h2(T`7.3 指标口径说明`));
addBullets([
T`六十秒停止暴露与十五分钟版本回滚是本期测试环境工程目标，不是所有业务副作用的通用恢复承诺；外部副作用按场景单独定义对账和补偿时限。`,
T`成功率、质量和成本改善必须由 L6 在独立留出集与声明环境中判定；生产监控用于持续验证，不反向修改历史证据。`,
T`任何指标不得单独成为放宽安全门槛的理由。门槛变更需要新 ADR、风险评估、人类审批和独立回归。`,
]);

// 8
children.push(h1(T`八、风险登记与应对`));
const riskRows=[
["风险","早期信号","应对与触发动作","Owner"],
["R-01 合同语义漂移","消费方各自解释错误、重试和状态。","冻结 WP-00；合同评审与兼容测试；破坏性变更升级主版本并评估关键路径。","R02"],
["R-02 PEP 旁路或 PDP 故障","测试可直接调用工具；PDP 超时仍执行。","统一动作调解；旁路静态扫描与运行时证明；安全关键失败关闭并告警。","R06B"],
["R-03 UNKNOWN 副作用重复","外部超时后出现重复订单或写入。","幂等记录、结果对账、补偿适配；未查明前停止同键重试并转人工。","R03B"],
["R-04 秘密或敏感数据进入经验","扫描发现凭证、跨租户或未授权数据。","立即隔离批次、停止消费、撤销派生物并保留审计；通过治理后才重新导出。","R07"],
["R-05 评测被候选操纵","候选读取答案、修改评测器或自评替代证据。","独立账户和控制面、留出集隔离、封印哈希、签名证据；违规候选作废。","R08"],
["R-06 影子环境保真度不足","回放与在线分布、依赖或时序差异显著。","标记证据降级或无效，不伪装为生产等价；补充高保真影子和在线影子。","R08／R09"],
["R-07 回滚只恢复代码","旧版本无法读取新状态，记忆或缓存仍污染。","回滚计划覆盖 Schema、记忆、缓存、依赖、在执行任务与外部副作用；演练失败停止发布。","R09"],
["R-08 A2A 预算与权限放大","子任务获得新预算、超深委派或取消失效。","DelegationContext 全局守恒、权限只衰减、深度与 TTL 限制；越界立即撤销链路。","R03B"],
["R-09 单一 SRE 成为瓶颈","环境、发布和回滚评审排队，手册只有一人会用。","R02／R11 参与演练；自动化门禁和运行手册；P3 起安排交叉值班的备份角色。","R02"],
["R-10 范围扩张挤压安全测试","新增模型、工具和场景导致关键路径滑期。","优先减少场景与集成，不削减 WP-11、14、18、21、22；变更需重新排期。","R01"],
];
addTable(riskRows,[65,120,210,65],{fontSize:14});
children.push(h2(T`8.1 风险升级规则`));
addBullets([
T`出现真实数据泄漏、生产写绕过、候选修改评测或发布控制面、不可解释重复副作用时，立即停止相关暴露并进入事件响应，不等例行会议。`,
T`任何高风险遗留项必须有 R01 的书面风险接受、R06A 的安全意见、补偿控制和到期日；不得用“后续优化”关闭。`,
T`回滚失败、证据无法复算或审计链断裂时，当前候选不得继续扩量，恢复上一安全版本并重新评测。`,
]);

// 9
children.push(h1(T`九、工程协作与变更治理`));
children.push(h2(T`9.1 建议代码与责任分区`));
addTable([
["目录／责任域","主 Owner","最小内容"],
["contracts／","R02","Envelope、Decision、Error、Task、接口 Schema、兼容规则和 ADR。"],
["kernel／","R03A／R03B","Access、TaskManager、StateMachine、Delegation、Recovery、HumanHandoff。"],
["runtime／","R04","Provider、Router、ContextSnapshot、Provenance、Budget、Fallback。"],
["capabilities／","R05A／R05B","AssetRegistry、MCP、Memory、Knowledge、Validator。"],
["trust／","R06A／R06B","ContractRegistry、PDP、PEP、Approval、DecisionEvidence。"],
["telemetry／","R07","Trace、BoundaryEvent、ExperienceFactory、DatasetGovernance。"],
["evaluation／","R08","EvalPlan、E0～E3、独立留出集、Evaluator、EvidenceSigner。"],
["evolution／","R10","CandidateFactory、Optimizer、SealedCandidate；无生产部署配置。"],
["platform／release／","R09","Sandbox、Environment、SupplyChain、ReleaseGate、Exposure、Rollback。"],
["qa／","R11","合同、集成、回放、故障、红队、E2E 和证据归档。"],
],[120,95,245],{fontSize:15});
children.push(h2(T`9.2 变更分类与审批`));
addTable([
["变更类型","最小审批与测试","生产路径"],
["普通实现修复","模块 Owner 评审；单元、合同和回归测试。","随下一签名版本走正常发布。"],
["接口破坏性变更","R02＋提供方＋消费方；迁移与兼容测试。","版本并行或显式迁移；运行中任务不被静默切换。"],
["安全策略或信任合同","R06A＋R02＋人类安全审批；对抗与旁路测试。","独立签名、可回滚；L7 无修改权限。"],
["评测器、数据集或门槛","R08＋R02；数据隔离与可复算验证。","只影响后续评测；历史证据保留原版本，禁止回填美化。"],
["发布与自治规则","R09＋R01＋R06A；止损和回滚演练。","默认缩小自治范围；高风险自动发布保持关闭。"],
],[120,205,135],{fontSize:15});
children.push(h2(T`9.3 人类控制进化与自动进化`));
addBullets([
T`人类控制进化：人类提出 ChangeProposal，L7 可辅助生成候选，但仍执行同一封印、独立评测和发布门禁。`,
T`自动进化：系统只自动生成和排序候选，消耗受限实验预算；是否进入生产由 L8 根据 L6 证据和授权策略决定。`,
T`紧急收缩：出现越权、数据污染、证据异常或不可恢复副作用时，立即关闭自动候选生成或自动灰度，保留只读审计与人工接管。`,
]);

// 10
children.push(h1(T`十、启动后十个工作日行动清单`));
const startupRows=[
["时间","主责","必须完成的具体动作","当日证据"],
["第 1 日","R01／R02","选定一个至两个场景；确认双闭环、九层、风险等级和不做事项；建立工作包看板。","项目章程、场景卡、风险初表、Owner 看板。"],
["第 2 日","R02／R11","冻结 Envelope、Decision、StandardError 和 Task 标识；先写非法迁移与缺字段拒绝测试。","Schema V0.1、合同测试、ADR-001。"],
["第 3 日","R09","建立代码库、依赖锁定、CI、制品签名、开发环境和秘密扫描。","干净构建记录、验签失败用例、扫描报告。"],
["第 4 日","R03A／R03B","实现 TaskSubmission 与 Task 状态机骨架；覆盖重复、乱序、取消和崩溃恢复。","接口测试、状态覆盖报告、恢复记录。"],
["第 5 日","R04／R05A／R05B","接入一个模型和一个工具测试替身；固定上下文快照、资产版本和来源。","可重放快照、资产合同、预算与来源样例。"],
["第 6 日","R06A／R06B","建立最小 Γ 合同、PDP 与一个真实 PEP；先验证 DENY 和失败关闭。","策略决定、拒绝证据、PDP 故障测试。"],
["第 7 日","R07","打通 Trace、TaskEvent、BoundaryEvent 和因果关联；验证遥测不阻塞控制路径。","因果 DAG、持久缓冲与脱敏报告。"],
["第 8 日","R03～R07","联调只读提交→模型／能力→结果→Trace；不开放真实写操作。","只读 E2E、版本化测试报告、问题清单。"],
["第 9 日","R11／全体 Owner","注入模型超时、工具异常、PDP 不可用、重复与乱序；执行安全评审。","故障矩阵、旁路扫描、风险更新。"],
["第 10 日","R01／R02／R11","执行 M0 预审并确定 P1 收尾范围；冻结关键路径和下一里程碑验收日期。","M0 预审记录、燃尽基线、P1 门禁清单。"],
];
addTable(startupRows,[60,80,210,110],{fontSize:14});
children.push(callout(T`启动原则：先把“不能做什么、失败时怎么办、由谁验收”做成可执行合同和测试，再追求模型效果与候选自动生成。`));

// Appendix
children.push(h1(T`附录 A：交付物与可编辑图源`));
children.push(h2(T`A.1 项目交付物索引`));
addTable([
["交付物","内容","维护角色"],
["总体与辅助视图","双闭环总览、信任协议视图、环境发布视图、模块接口视图。","R02"],
["Mermaid 源码汇总","三张辅助视图的 .mmd 源码汇总为 Markdown 代码块，可继续编辑和渲染。","R02"],
["工作包认领跑表","26 个工作包的唯一 Owner、依赖、交付物、验收测试和状态。","各 Owner／R11"],
["接口责任矩阵","IF-01～IF-21 的合同 Owner、调用关系和变更要求。","R02／各接口 Owner"],
["里程碑与门禁","M0～M5、完成定义、E2E-01～11、风险登记和变更规则。","R01／R11"],
["启动清单","十个工作日的具体动作、主责和每日证据。","R01／R02"],
],[120,250,90],{fontSize:16});
children.push(h2(T`A.2 图源文件约定`));
addBullets([
T`01_trust_protocol.mmd：B1～B5、Γ 合同、PDP／PEP、BoundaryEvent 与 E1～E3。`,
T`02_environment_release.mmd：E0～E5、L0／L6／L8 权力区别、发布门禁、止损、回滚和经验沉淀。`,
T`03_module_interfaces.mmd：双闭环、IF-01～IF-21 和模块 Owner；重复接口在图中合并，在第五章完整展开。`,
T`图与实现冲突时，不得直接改图掩盖偏差；先提交 ADR 和接口变更，经过评审后同步更新图、合同、任务与测试。`,
]);
children.push(note(T`文档结束。当前所有开发任务状态均为“已认领（未开始）”。`));

const doc = new Document({
  features:{updateFields:true},
  numbering:{config:[{reference:"bullet-list",levels:[{level:0,format:LevelFormat.BULLET,text:"•",alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:420,hanging:220}}}}]}]},
  sections:[{
    properties:{page:{margin:{top:850,bottom:800,left:900,right:900}}},
    headers:{default:new Header({children:[para(run(T`生产级自进化 Agent｜研发组队与任务认领项目文档`,{font:headFont,size:17,bold:true,color:palette.primary}),{alignment:AlignmentType.CENTER,spacing:{after:0}})]})},
    footers:{default:new Footer({children:[para(new TextRun({children:[PageNumber.CURRENT],font:bodyFont,size:18,color:palette.light}),{alignment:AlignmentType.CENTER,spacing:{after:0}})]})},
    children,
  }],
});
fs.writeFileSync(outputPath,await Packer.toBuffer(doc));
