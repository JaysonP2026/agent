import fs from "node:fs";
import path from "node:path";
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel,
  ImportedXmlComponent, LevelFormat, PageBreak, PageNumber, Packer,
  Paragraph, ShadingType, Table, TableCell, TableLayoutType, TableRow,
  TextRun, VerticalAlign, WidthType, convertInchesToTwip,
} from "docx";

const outputPath=process.argv[2];
const docKey=process.env.DOC_KEY;
if(!outputPath||!docKey) throw new Error("Usage: node create.js /abs/output.docx <shared|L0|...|L8|MM>");
const data=JSON.parse(fs.readFileSync(path.join(path.dirname(outputPath),"..","work_module_design","design_data.json"),"utf8"));
const actualToc=JSON.parse(fs.readFileSync(path.join(path.dirname(outputPath),"..","work_module_design","actual_toc_pages.json"),"utf8"));
const pageFor=(title,fallback)=>actualToc[docKey]?.[title]?.[0]??fallback;
const layer=data.layers.find((x)=>x.id===docKey);
if(docKey!=="shared"&&!layer) throw new Error(`Unknown document key ${docKey}`);
const T=String.raw;
const palette={dark:"24353A",primary:"355C60",light:"65767C",border:"D8E0E3",fill:"EAF1F1",alt:"F8FAFA",amber:"8B6338",amberFill:"FBF3E8"};
const bodyFont={ascii:"Times New Roman",hAnsi:"Times New Roman",cs:"Times New Roman",eastAsia:"SimSun"};
const headFont={ascii:"Arial",hAnsi:"Arial",cs:"Arial",eastAsia:"Microsoft YaHei"};
const monoFont={ascii:"Consolas",hAnsi:"Consolas",cs:"Consolas",eastAsia:"Microsoft YaHei"};
const children=[];
const run=(text,options={})=>new TextRun({text:String(text??""),font:bodyFont,size:21,color:palette.dark,...options});
const para=(content,options={})=>new Paragraph({spacing:{after:130,line:275},...options,children:Array.isArray(content)?content:[content]});
const body=(text,options={})=>para(run(text,options),{indent:{firstLine:convertInchesToTwip(0.31)}});
const plain=(text,options={})=>para(run(text,options));
const note=(text)=>para(run(text,{size:18,color:palette.light,italics:true}),{spacing:{after:110,line:245}});
const h1=(text)=>para(run(text,{font:headFont,size:30,bold:true,color:palette.dark}),{heading:HeadingLevel.HEADING_1,spacing:{before:320,after:160},keepNext:true});
const h2=(text)=>para(run(text,{font:headFont,size:24,bold:true,color:palette.primary}),{heading:HeadingLevel.HEADING_2,spacing:{before:250,after:120},keepNext:true});
const label=(text)=>para(run(text,{font:headFont,size:21,bold:true,color:palette.primary}),{spacing:{before:160,after:80},keepNext:true});
const bullet=(text)=>para(run(text),{numbering:{reference:"bullet-list",level:0},spacing:{after:80,line:265}});
const pageBreak=()=>new Paragraph({children:[new PageBreak()]});
const step=(name,text)=>para([run(name+"　",{bold:true,color:palette.primary}),run(text)],{spacing:{after:100,line:265}});
const cell=(text,width,options={})=>{
  const lines=String(text??"").split("\n");
  return new TableCell({
    children:lines.map((line)=>para(run(line,{size:options.fontSize||16,bold:!!options.header,color:options.header?palette.primary:palette.dark,font:options.mono?monoFont:bodyFont}),{spacing:{after:0,line:options.fontSize<=14?195:215}})),
    width:{size:width,type:WidthType.DXA},
    margins:{top:90,bottom:90,left:90,right:90},
    verticalAlign:VerticalAlign.CENTER,
    shading:options.fill?{type:ShadingType.CLEAR,fill:options.fill}:undefined,
  });
};
const borders=Object.fromEntries(["top","left","bottom","right","insideHorizontal","insideVertical"].map((k)=>[k,{style:BorderStyle.SINGLE,size:4,color:palette.border}]));
const table=(rows,widthsPt,options={})=>{
  const widths=widthsPt.map((x)=>Math.round(x*20));
  return new Table({width:{size:widths.reduce((a,b)=>a+b,0),type:WidthType.DXA},columnWidths:widths,layout:TableLayoutType.FIXED,borders,
    rows:rows.map((row,ri)=>new TableRow({tableHeader:ri===0,cantSplit:options.cantSplit??true,children:row.map((v,ci)=>cell(v,widths[ci],{header:ri===0,fill:ri===0?palette.fill:(ri%2===0?palette.alt:undefined),fontSize:options.fontSize||16,mono:options.mono}))}))});
};
const addTable=(rows,widths,options={})=>{children.push(table(rows,widths,options));children.push(para(run(""),{spacing:{after:30}}));};
const callout=(text,amber=false)=>addTable([[text]],[460],{fontSize:18});
const addBullets=(items)=>items.filter(Boolean).forEach((x)=>children.push(bullet(x)));
const xmlEscape=(v)=>String(v).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
const toc=(entries)=>{
  const cached=entries.map(({title,level,page})=>{const indent=Math.max(0,level-1)*340;return `<w:p><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="9000"/></w:tabs><w:ind w:left="${indent}"/></w:pPr><w:r><w:t>${xmlEscape(title)}</w:t></w:r><w:r><w:tab/></w:r><w:r><w:t>${page}</w:t></w:r></w:p>`;}).join("");
  return ImportedXmlComponent.fromXmlString(`<w:sdt xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:sdtPr><w:alias w:val="目录"/></w:sdtPr><w:sdtContent><w:p><w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/><w:instrText xml:space="preserve"> TOC \\o &quot;1-3&quot; \\h \\z \\u </w:instrText><w:fldChar w:fldCharType="separate"/></w:r></w:p>${cached}<w:p><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p></w:sdtContent></w:sdt>`).root[0];
};
const codeBlock=(text)=>new Table({width:{size:9200,type:WidthType.DXA},columnWidths:[9200],layout:TableLayoutType.FIXED,borders,rows:[new TableRow({cantSplit:false,children:[new TableCell({width:{size:9200,type:WidthType.DXA},margins:{top:130,bottom:130,left:150,right:150},shading:{type:ShadingType.CLEAR,fill:"F3F6F6"},children:String(text).split("\n").map((line)=>para(run(line,{font:monoFont,size:15}),{spacing:{after:0,line:200}}))})]})]});
const title="生产级自进化 Agent";
const docTitle=docKey==="shared"?"共享合同与统一交互详细设计":`${docKey} ${layer.title}详细设计`;
const fileInterfaces=docKey==="MM"?data.media_interfaces:data.interfaces;
const relatedInterfaces=docKey==="shared"?data.interfaces:docKey==="MM"?data.media_interfaces:data.interfaces.filter((i)=>i.route.includes(docKey)||i.owner===({L0:"R09",L1:"R04",L2:"R03A",L3:"R05A",L4:"R06A",L5:"R07",L6:"R08",L7:"R08",L8:"R09"}[docKey]));

function cover(subtitle,descriptor){
  children.push(para(run(title,{font:headFont,size:46,bold:true,color:palette.dark}),{alignment:AlignmentType.CENTER,spacing:{before:1600,after:240}}));
  children.push(para(run(subtitle,{font:headFont,size:31,bold:true,color:palette.primary}),{alignment:AlignmentType.CENTER,spacing:{after:420}}));
  children.push(para(run(descriptor,{size:22,color:palette.light}),{alignment:AlignmentType.CENTER,spacing:{after:800}}));
  children.push(callout(T`独立性声明：本册是独立模块设计文档，不与原总体架构、接口规范或研发项目文档合并。双闭环与九层权力边界保持不变；L7只有提案权，L6独立评价，L8决定发布。`));
  children.push(para(run(T`版本：V1.0　　日期：2026 年 10 月　　文档状态：研发实施基线`,{size:20,color:palette.light}),{alignment:AlignmentType.CENTER,spacing:{before:700,after:0}}));
  children.push(pageBreak());
}
function addToc(entries){
  children.push(para(run(T`目录`,{font:headFont,size:31,bold:true,color:palette.dark}),{spacing:{after:180}}));
  children.push(note(T`目录页码为当前排版参考；在 Word 或 WPS 中更新域即可刷新。`));
  children.push(toc(entries));children.push(pageBreak());
}
function documentControl(scope,owners,interfaces){
  addTable([["控制项","本册定义"],["设计范围",scope],["责任边界",owners],["接口范围",interfaces],["规范强度","MUST为发布门禁；SHOULD偏离需ADR；示例字段不替代机器可读Schema。"],["配套合同","接口合同目录中的Protobuf、JSON Schema与interface_catalog.json；冲突时先提交合同变更与ADR。"]],[95,365],{fontSize:17});
}
function interfaceSection(iface,index){
  children.push(h2(`${iface.id} ${iface.name}`));
  addTable([["合同项","定义"],["唯一合同Owner",iface.owner],["提供方→消费方",iface.route],["操作",iface.operations],["模式",iface.mode],["请求关键字段",iface.request],["响应关键字段",iface.response],["幂等／故障语义",iface.reliability],...(iface.errors?[["标准错误",iface.errors]]:[])],[105,355],{fontSize:16});
  children.push(label("强制验收断言"));
  addBullets([
    `合同测试固定${iface.id}的请求、响应、版本和错误样例，提供方与消费方均通过。`,
    `身份、租户、Trace、deadline、合同版本与数据用途在${iface.route}间不丢失。`,
    `故障注入验证：${iface.reliability}`,
    `审计证据可由message_id、task_id或相应对象摘要关联到L5原始事件。`
  ]);
}
function generatedComponents(mod){
  return [
    ["ContractAdapter",`校验${mod.inputs}的Schema、身份、租户、版本、预算和用途，拒绝未知高风险字段。`],
    [`${mod.name}Core`,`执行本模块核心职责：${mod.mission}`],
    ["StateCoordinator",`维护${mod.owns}的一致性、幂等、版本和持久化；不得把进程内存作为唯一事实源。`],
    ["IntegrationEvidence",`通过${mod.deps}完成协作，输出${mod.outputs}并记录操作、用量、错误与证据引用。`]
  ];
}
function moduleDesign(mod,index){
  children.push(h2(`${mod.id} ${mod.name}${mod.key?"｜关键模块":""}`));
  addTable([["设计项","模块定义"],["职责",mod.mission],["拥有状态／事实",mod.owns],["主要输入",mod.inputs],["主要输出",mod.outputs],["协作者",mod.deps],["禁止事项",mod.prohibited]],[100,360],{fontSize:16});
  children.push(label("内部组件与职责"));
  addTable([["内部组件","详细职责"],...(mod.components.length?mod.components:generatedComponents(mod))],[125,335],{fontSize:16});
  children.push(label("操作接口定义"));
  addTable([["操作","请求关键字段","响应关键字段","模式／效果","稳定错误"],...mod.apis.map((a)=>[a.name,a.request,a.response,`${a.mode}／${a.effect}`,a.errors])],[64,132,112,68,84],{fontSize:14,cantSplit:false});
  children.push(note(T`所有操作默认携带共享Envelope；表中列出业务payload关键字段。命令必须验证expected_revision或幂等键，Query必须声明一致性，Control优先于普通命令。`));
  children.push(label("主处理时序"));
  const first=mod.apis[0];
  [
    `接收${first.name}，从Envelope验证主体、租户、任务、合同、deadline和预算，固定输入版本。`,
    `ContractAdapter检查${first.request}，对未知字段、过期版本和越范围用途执行拒绝或隔离。`,
    `${mod.name}Core执行“${mod.mission}”，协作者仅限于${mod.deps}。`,
    `StateCoordinator以幂等键或expected_revision持久化${mod.owns}，写冲突返回STALE_REVISION或对应冲突码。`,
    `返回${first.response}，向L5追加操作、版本、用量、错误与证据；安全拒绝和取消不依赖遥测成功。`
  ].forEach((s,i)=>children.push(step(String(i+1).padStart(2,"0"),s)));
  if(mod.states.length){children.push(label("模块状态与不变量"));addTable([["状态对象／路径与约束"],...mod.states.map((x)=>[x])],[460],{fontSize:16,cantSplit:false});}
  children.push(label("故障、恢复与禁止回退"));
  const failures=mod.failures.length?mod.failures:[
    ["合同或版本不兼容","Schema、版本、摘要或有效属性检查失败","拒绝当前操作并保留请求与合同证据","不得自动选择更高权限或未验证版本"],
    ["协作者不可用",`调用${mod.deps}超时或返回不可用`,"按操作效果选择有限重试、排队、安全暂停或人工；消耗原预算","不得由多个模块叠加无界重试"],
    [mod.apis.some((a)=>a.errors.includes("UNKNOWN"))?"结果UNKNOWN":"重复或乱序事件",mod.apis.some((a)=>a.errors.includes("UNKNOWN"))?"请求可能已生效但缺少权威回执":"revision、sequence或causation过期",mod.apis.some((a)=>a.errors.includes("UNKNOWN"))?"保持UNKNOWN并对账，未解决前冻结同键副作用":"记录但不推进状态，读取最新快照后决定","不得把UNKNOWN映射成普通失败重试，或按到达顺序覆盖新状态"]
  ];
  addTable([["故障","检测依据","处理与恢复","禁止行为"],...failures],[78,112,150,120],{fontSize:15,cantSplit:false});
  children.push(label("可观测性、安全与资源设计"));
  addBullets([
    `审计维度：操作、主体、租户、Task／对象ID、合同与AgentVersion、输入输出摘要、Decision（如涉及）和错误码。`,
    `服务指标：请求量、P95／P99时延、拒绝率、冲突率、恢复时长、资源用量和待对账项；指标不得包含秘密正文。`,
    `安全断言：${mod.prohibited}`,
    `资源断言：所有重试、异步作业和级联调用继承原deadline与预算；取消后停止新工作并保留在途事实。`
  ]);
  children.push(label("模块验收测试"));
  const tests=mod.tests.length?mod.tests:[
    `${first.name}的正常、缺字段、非法版本、重复请求与越权请求均有自动测试。`,
    `${mod.owns}在进程崩溃后可恢复，重复事件不产生重复状态或副作用。`,
    `协作者超时、取消、乱序和预算耗尽时，错误与恢复路径符合本模块接口表。`,
    `输出${mod.outputs}可由L5追溯到输入、版本、主体和处理证据。`
  ];
  addBullets(tests);
}

function buildLayer(){
  const isMM=docKey==="MM";
  cover(docTitle,isMM?"跨层媒体数据面｜MediaRef｜异步与流式｜血缘与独立评测":`${layer.modules.length} 个模块｜架构设计｜详细设计｜操作接口｜故障恢复｜验收测试`);
  const base=7+layer.modules.length*3;
  const entries=[
    {title:"一、架构设计",level:1,page:pageFor("一、架构设计",3)},{title:"二、对外接口设计",level:1,page:pageFor("二、对外接口设计",6)},{title:"三、模块详细设计",level:1,page:pageFor("三、模块详细设计",8)},
    ...layer.modules.map((m,i)=>({title:`${m.id} ${m.name}`,level:2,page:pageFor(`${m.id} ${m.name}`,9+i*3)})),
    {title:"四、状态机与故障语义",level:1,page:pageFor("四、状态机与故障语义",base)},{title:"五、部署、配置与运行设计",level:1,page:pageFor("五、部署、配置与运行设计",base+2)},{title:"六、测试与验收矩阵",level:1,page:pageFor("六、测试与验收矩阵",base+4)},{title:"附录 A：跨文档一致性要求",level:1,page:pageFor("附录 A：跨文档一致性要求",base+6)}
  ];
  addToc(entries);
  children.push(h1("一、架构设计"));
  children.push(h2("1.1 使命、范围与权力边界"));
  children.push(body(layer.mission));
  children.push(callout(`拥有与边界：${layer.owns}`));
  documentControl(layer.mission,layer.owns,relatedInterfaces.length?relatedInterfaces.map((x)=>x.id).join("、"):"本层内部操作接口；共享IF见各模块协作合同");
  children.push(h2("1.2 模块组成与职责分解"));
  addTable([["模块","关键性","核心职责"],...layer.modules.map((m)=>[`${m.id}\n${m.name}`,m.key?"关键":"标准",m.mission])],[100,55,305],{fontSize:15,cantSplit:false});
  children.push(h2("1.3 控制面、数据面与证据面"));
  addTable([
    ["视图","本册架构设计","禁止耦合"],
    ["控制面",`由${layer.modules.map((m)=>m.id).join("、")}分别处理命令、查询、控制与状态；跨层操作复用共享Envelope。`,"不得由一个便捷控制进程合并所有权限、状态与秘密。"],
    ["数据面",isMM?"对象存储、受控上传、沙箱解码、推理worker、派生媒体和流式传输；控制消息只传MediaRef。":"持久化、外部协议与执行适配按模块合同隔离；大对象和秘密不进入通用Trace。","不得绕过真实数据或动作路径上的PDP／PEP。"],
    ["证据面","每个模块输出操作事实、版本、因果、用量和错误，由L5形成追加事件、因果DAG与只读投影。","不得事后改写原始事实，也不得用模型补造缺失证据。"]
  ],[72,250,138],{fontSize:16});
  children.push(h2("1.4 关键端到端协作流程"));
  for(const flow of layer.flows){children.push(label(flow.name));flow.steps.forEach((s,i)=>children.push(step(String(i+1).padStart(2,"0"),s)));}
  children.push(h2("1.5 层内架构不变量"));
  addBullets(layer.modules.map((m)=>`${m.id}：${m.prohibited}`));
  children.push(h1("二、对外接口设计"));
  children.push(body("本章只展开与本册直接相关的跨层逻辑接口；模块内部操作在第三章逐项定义。接口Owner负责合同协调，不代表可以单方面改变其他层的安全或状态语义。"));
  if(!relatedInterfaces.length){children.push(callout("本册没有新增跨层IF编号；所有对外调用复用共享合同及第三章模块操作，不得私建旁路接口。",true));}
  relatedInterfaces.forEach(interfaceSection);
  children.push(h1("三、模块详细设计"));
  children.push(body("每个模块均定义职责、拥有状态、内部组件、操作接口、主时序、故障恢复、观测与验收。标记为“关键模块”的部分给出更细的内部组件和专用状态；标准模块不得因此省略合同与测试。"));
  layer.modules.forEach(moduleDesign);
  children.push(h1("四、状态机与故障语义"));
  children.push(h2("4.1 核心状态机"));
  addTable([["对象","主状态路径","强制约束"],...layer.states.map((s)=>[s.object,s.path,s.rule])],[95,220,145],{fontSize:16,cantSplit:false});
  children.push(h2("4.2 统一故障处理矩阵"));
  addTable([
    ["故障类别","首先处理者","默认语义","恢复门禁"],
    ["请求重复／乱序","接收操作的模块","按幂等键、revision、sequence和因果ID去重；过期事实只记录。","不得重复推进状态或执行副作用。"],
    ["依赖超时","拥有该交互的模块","根据EffectProfile区分未提交、已提交和UNKNOWN；预算与deadline持续消耗。","UNKNOWN未解决不得自动重放。"],
    ["PDP／合同不可用","最近PEP或模块ContractAdapter","安全关键失败关闭；明确只读缓存合同除外。","恢复后重新决策，不自动补放。"],
    ["进程崩溃／部分写入","状态所有者","从持久事件与检查点恢复，先盘点在途副作用。","状态与外部事实一致后才开放新动作。"],
    ["遥测或审计投影故障","事件生产者与L5","本地持久缓冲，安全拒绝与取消优先；投影标记STALE／GAP。","不得因投影缺失伪造成功或删除原始事实。"]
  ],[90,100,170,100],{fontSize:15,cantSplit:false});
  children.push(h2("4.3 UNKNOWN与对账合同"));
  addBullets([
    "SUCCESS、FAILURE与UNKNOWN是一等操作结果；UNKNOWN表示结果不确定，不表示永久失败，也不表示永远不可重试。",
    "副作用未对账前automatic_retry_permitted=false、reconciliation_required=true；允许只读状态查询。",
    "对账确认未生效后，才能在预算和策略允许时生成新attempt；确认已生效后进入验证或受控补偿。",
    "对账超过deadline转HUMAN_REQUIRED；不得盲目补偿，也不得通过另一接口重试同一效果。"
  ]);
  children.push(h1("五、部署、配置与运行设计"));
  children.push(h2("5.1 部署与信任域"));
  children.push(body(layer.deployment));
  addTable([
    ["配置组","必须版本化的内容","变更与回滚要求"],
    ["身份与租户","工作负载身份、租户绑定、委派和访问策略。","独立审批；撤销优先；禁止由payload覆盖。"],
    ["合同与版本","接口Schema、AgentVersion、依赖闭包、媒体与数据快照。","运行中对象固定兼容版本；实质变化生成新ID。"],
    ["可靠执行","超时、重试、幂等、取消、背压、对账和补偿。","非幂等动作默认不自动重试；控制命令优先。"],
    ["资源与数据","CPU／GPU／Token／媒体／费用预算，分类、用途、保留与驻留。","超预算停止或合规降级；不得关闭安全检查。"],
    ["观测与证据","事件Schema、因果ID、证据保留、投影版本和告警阈值。","追加更正，历史证据不可覆盖。"]
  ],[85,235,140],{fontSize:16});
  children.push(h2("5.2 运行手册最小内容"));
  addBullets([
    "启动：验证依赖闭包、合同版本、密钥或身份代理、持久化和遥测缓冲；任何安全关键检查失败不开放流量。",
    "停止：先停止新请求与新副作用，再处理在途操作、UNKNOWN和临时资源；保留审计与人工接管入口。",
    "恢复：按状态所有者重建，先对账外部事实，再恢复开放决策点；恢复后运行合同与故障回归。",
    "值班：告警包含对象ID、版本、Trace、错误码和证据引用，不包含秘密或未经授权媒体正文。"
  ]);
  children.push(h1("六、测试与验收矩阵"));
  children.push(h2("6.1 分层验收门禁"));
  addBullets(layer.acceptance);
  children.push(h2("6.2 模块覆盖与测试焦点"));
  addTable([["模块","接口覆盖","故障与安全验收焦点"],...layer.modules.map((m)=>[`${m.id} ${m.name}`,m.apis.map((a)=>a.name).join("、"),m.prohibited])],[105,145,210],{fontSize:14,cantSplit:false});
  children.push(h2("6.3 完成定义"));
  addBullets([
    "每个操作均有提供方、消费方、Schema、黄金样例、标准错误和版本兼容测试。",
    "正常、异常、超时、重复、乱序、取消、崩溃恢复和预算耗尽均有可重复测试。",
    "高影响路径完成PEP旁路扫描、动作哈希绑定、审批失效与UNKNOWN对账测试。",
    "代码、配置、接口、状态、文档与测试证据版本一致，无未声明手工步骤或占位项。"
  ]);
  children.push(h1("附录 A：跨文档一致性要求"));
  addBullets([
    "共享合同册是Envelope、Decision、StandardError、EffectProfile与IF-01～IF-21的共同基线；本册不得复制出不同语义。",
    "模块ID、操作名和错误码变更先改机器可读合同，再同步提供方、消费方、合同测试和本册。",
    "多模态扩展册独立定义IF-22～IF-28；不得通过新增媒体字段绕过现有动作、数据和发布合同。",
    "原文档保持不变；若总体架构变更，先提交ADR并评估双闭环、九层、Owner、状态和故障语义影响。"
  ]);
}

function buildShared(){
  cover(docTitle,"Envelope｜Decision｜StandardError｜UNKNOWN｜IF-01～IF-21｜版本与合同测试");
  const entries=[
    {title:"一、合同范围与全局不变量",level:1,page:pageFor("一、合同范围与全局不变量",3)},{title:"二、统一交互与Envelope",level:1,page:pageFor("二、统一交互与Envelope",6)},{title:"三、Decision与动作绑定",level:1,page:pageFor("三、Decision与动作绑定",9)},{title:"四、结果、错误与恢复语义",level:1,page:pageFor("四、结果、错误与恢复语义",12)},{title:"五、核心数据对象与所有权",level:1,page:pageFor("五、核心数据对象与所有权",15)},{title:"六、IF-01～IF-21接口详细定义",level:1,page:pageFor("六、IF-01～IF-21接口详细定义",18)},
    ...data.interfaces.map((x,i)=>({title:`${x.id} ${x.name}`,level:2,page:pageFor(`${x.id} ${x.name}`,19+i*2)})),{title:"七、版本、兼容与合同测试",level:1,page:pageFor("七、版本、兼容与合同测试",63)},{title:"八、机器可读合同与生成规则",level:1,page:pageFor("八、机器可读合同与生成规则",66)},{title:"九、合同验收清单",level:1,page:pageFor("九、合同验收清单",68)}
  ];
  addToc(entries);
  children.push(h1("一、合同范围与全局不变量"));
  children.push(body("本册独立定义所有模块共享的交互、决策、错误、数据与版本语义。IF-22～IF-28属于多模态扩展册，不改变本册既有接口编号。逻辑接口可映射为RPC、消息、事件或本地调用，但不得因部署合并而丢失合同。"));
  documentControl("共享Envelope、Decision、错误、数据对象、IF-01～IF-21、兼容与测试。","各对象由指定层唯一所有；共享合同不等于共享数据库或无边界写入。","IF-01～IF-21；多模态扩展IF-22～IF-28在独立分册定义。");
  children.push(callout(T`自动进化必须可控、可验证、可灰度、可回滚。\nAgent 不得自行放宽安全策略、独立评测标准和发布门槛。\n高风险生产操作必须能够审批、止损和回滚。\n未提供任何凭据或秘密文件；不得把密钥写入 Trace、经验或训练数据。`,true));
  children.push(h2("1.1 全局不变量"));
  addBullets(data.shared.invariants);
  children.push(h2("1.2 五类交互"));
  addTable([
    ["类型","用途","强制语义","示例"],
    ["Command","请求改变状态或执行动作。","接受／拒绝＋当前状态；异步返回操作ID；幂等与revision。","SubmitTask、ExecuteAction。"],
    ["Query","读取事实或只读计算视图。","一致性、版本、来源与新鲜度；缓存不得跨授权范围。","GetTask、ResolveAsset。"],
    ["Event","通知已经发生的事实。","追加、因果、消费者幂等；事件不是可撤销命令。","TaskCompleted、BoundaryDecided。"],
    ["Transfer","跨边界传递数据、上下文或资产。","T／A／C／S、用途、来源、摘要和保留完整传播。","ExperienceExport、MediaRef。"],
    ["Control","取消、暂停、限流、止损和回滚。","优先于普通命令；返回实际执行状态，不伪造成功。","CancelTask、StopExposure。"]
  ],[65,120,195,80],{fontSize:16});
  children.push(h1("二、统一交互与Envelope"));
  children.push(h2("2.1 字段定义"));
  addTable([["字段组","必需字段","语义与约束"],...data.shared.envelope_fields],[82,190,188],{fontSize:15,cantSplit:false});
  children.push(h2("2.2 Envelope最小JSON示例"));
  children.push(codeBlock(T`{
  "message_id": "msg_01J...",
  "message_type": "Command.ActionExecute",
  "schema_version": "1.0",
  "trace_id": "tr_...",
  "causation_id": "msg_...",
  "task_id": "task_...",
  "attempt_id": "attempt_...",
  "tenant_id": "tenant_...",
  "agent_version": "av_...",
  "environment": "production",
  "contract": {"interface_id": "IF-07", "version": "1.0"},
  "deadline": "2026-10-29T10:00:00Z",
  "idempotency_key": "effect_...",
  "budget": {"remaining_cost": 0.42, "remaining_tools": 2},
  "media_refs": [],
  "payload": {}
}`));
  children.push(h2("2.3 可靠执行规则"));
  addBullets([
    "deadline与本地超时同时存在，本地超时不晚于剩余deadline；超时不等于动作未发生。",
    "相同idempotency_key＋相同请求哈希返回同一逻辑结果；同键不同请求必须拒绝。",
    "重试只由交互所有者按合同执行，采用有限次数、指数退避和抖动，并计入原预算。",
    "事件消费者按event_id＋consumer去重，状态迁移使用revision，副作用使用effect_key。",
    "背压返回容量和retry_after；调用方不得通过增加并发或更换通道绕过。"
  ]);
  children.push(h1("三、Decision与动作绑定"));
  children.push(h2("3.1 Decision类型"));
  addTable([["决定","允许行为与证据"],...data.shared.decision_types],[135,325],{fontSize:16});
  children.push(h2("3.2 绑定范围"));
  addBullets([
    "Decision必须绑定actor、tenant、action_hash、resource、environment、policy_hash、contract_version和expires_at。",
    "ApprovalGrant进一步绑定审批人、范围、允许次数和证据；任何实质动作变化都生成新action_hash。",
    "ALLOW_WITH_CONSTRAINTS只能缩小原请求；PEP无法执行约束时返回CONSTRAINT_NOT_ENFORCEABLE。",
    "缓存Decision仅在同主体、同动作、同资源、同环境、同策略版本和有效TTL内使用。"
  ]);
  children.push(h2("3.3 媒体与异步动作扩展"));
  addTable([
    ["合同","关键字段","设计约束"],
    ["MediaRef","media_id、content_digest、modality、media_attributes、provenance_ref","只传不透明引用与摘要，不传永久存储地址。"],
    ["ExecutionProfile","execution_mode、progress_supported、cancellation_supported、reconciliation_required","SYNC、JOB、STREAM与模态解耦。"],
    ["EffectProfile","effect_class、credential_class、output_sink、data_egress_class","按实际副作用和数据流向授权。"],
    ["ResourceBudget","token、cost、gpu_ms、media_seconds、frames、bytes、storage、bandwidth","重试、委派和重连不重置预算。"]
  ],[90,190,180],{fontSize:16});
  children.push(h1("四、结果、错误与恢复语义"));
  children.push(h2("4.1 SUCCESS／FAILURE／UNKNOWN"));
  addTable([
    ["结果","含义","允许后续动作","禁止行为"],
    ["SUCCESS","权威结果已确认成功。","验证业务结果并固定证据。","仅凭模型或工具自述直接标业务成功。"],
    ["FAILURE","权威结果已确认未成功或未提交。","按错误类别有限重试、降级、恢复或失败。","把已提交但结果未知的情况映射为普通FAILURE。"],
    ["UNKNOWN","请求可能已生效，当前无法确定权威结果。","只读对账；确认未生效后再决定是否新attempt。","未对账自动重放、盲目补偿或换通道重试。"]
  ],[70,145,150,95],{fontSize:16});
  children.push(h2("4.2 StandardError字段"));
  addTable([
    ["字段","定义","强制规则"],
    ["code","稳定机器可读原因码。","控制分支不得解析自然语言message。"],
    ["class","VALIDATION／AUTH／RATE_LIMIT／TRANSIENT／PERMANENT／CONFLICT／UNKNOWN。","UNKNOWN不得被普通异常吞掉。"],
    ["retryable／retry_after","当前是否允许重试及最早时间。","副作用UNKNOWN在对账前为false。"],
    ["owner","负责后续处理的模块。","恢复责任不能默认推给调用方猜测。"],
    ["evidence_ref","Trace、BoundaryEvent或执行回执。","不得只返回模型生成解释。"],
    ["recovery_hint","机器可执行恢复建议及所需权限。","建议本身不授予新权限。"]
  ],[95,205,160],{fontSize:16});
  children.push(h2("4.3 标准错误码目录"));
  addTable([["code","class","自动重试","处理语义"],...data.shared.error_codes],[120,70,100,170],{fontSize:15,cantSplit:false});
  children.push(h2("4.4 UNKNOWN对账时序"));
  ["执行器返回UNKNOWN并保留execution_id、attempt_id和effect_key。","RecoveryManager冻结同键副作用重试并设置reconciliation_deadline。","只读查询外部状态、provider_request_id或业务事实，允许有限状态查询重试。","确认COMMITTED后验证或补偿；确认NOT_COMMITTED后按预算与策略生成新attempt。","持续未知则转HUMAN_REQUIRED，完整保留在途事实与证据。"].forEach((s,i)=>children.push(step(String(i+1).padStart(2,"0"),s)));
  children.push(h1("五、核心数据对象与所有权"));
  addTable([["对象","唯一所有者","核心内容与不变量"],...data.shared.data_objects],[125,105,230],{fontSize:15,cantSplit:false});
  children.push(h2("5.1 状态与事件规则"));
  addBullets([
    "Task、Candidate、Release、MediaJob等状态分别由所有者维护，跨模块不得共享可写业务表。",
    "状态命令使用expected_revision；事件只描述已发生事实，历史通过追加更正而非覆盖。",
    "操作结果与业务任务状态分开保存，避免一个UNKNOWN操作把整个Task永久标成普通FAILED。",
    "原始事件与派生投影分离；投影包含source_offset、projection_version和freshness。"
  ]);
  children.push(h1("六、IF-01～IF-21接口详细定义"));
  children.push(body("以下接口为逻辑合同。所有请求除所列业务字段外均携带共享Envelope；响应和错误必须能关联到同一Trace与操作ID。"));
  data.interfaces.forEach(interfaceSection);
  children.push(h1("七、版本、兼容与合同测试"));
  children.push(h2("7.1 兼容规则"));
  addBullets([
    "新增可选字段且旧消费者语义不变可作为兼容变更；删除字段、缩窄语义、改变错误或状态边属于破坏性变更。",
    "破坏性变更升级主版本并并行提供迁移；运行中Task固定兼容版本，不自动切换最新配置。",
    "Protobuf保留字段编号，禁止复用已删除编号；JSON Schema不得静默把未知高风险字段当作可忽略。",
    "合同变更必须同时包含提供方、消费方或测试替身、Schema、黄金样例和Owner评审。"
  ]);
  children.push(h2("7.2 强制测试矩阵"));
  addTable([
    ["测试层","必须覆盖","阻断条件"],
    ["Schema","正反向兼容、必填、枚举、保留编号、未知字段和敏感字段。","构建失败或语义漂移。"],
    ["消费者驱动合同","每个操作的提供方与消费方期望、错误和版本。","任一消费方不兼容。"],
    ["跨语言黄金样例","Rust、Python、TypeScript序列化、动作哈希与UNKNOWN。","静默转换、哈希不同或枚举丢失。"],
    ["可靠性与故障","重复、乱序、超时、取消、背压、崩溃和UNKNOWN对账。","盲目重试、状态覆盖或预算重置。"],
    ["安全与发布","PEP旁路、审批过期、候选／证据篡改、留出集和回滚。","任何绕过、证据不匹配或不可止损。"]
  ],[90,240,130],{fontSize:16});
  children.push(h1("八、机器可读合同与生成规则"));
  children.push(body("本册配套接口合同目录提供common.proto、agent_interfaces.proto、media.proto、common.schema.json、media.schema.json与interface_catalog.json。文档用于解释语义，机器文件用于生成类型与自动检查；二者必须在同一变更中更新。"));
  addTable([
    ["文件","覆盖范围","自动检查"],
    ["common.proto","Envelope、Decision、错误、结果、预算、执行与副作用Profile。","保留编号、枚举与UNKNOWN黄金样例。"],
    ["agent_interfaces.proto","IF-01～IF-21逻辑服务与操作命名。","服务覆盖与接口目录一致。"],
    ["media.proto","MediaRef、MediaJob、Stream与IF-22～IF-28。","媒体引用、执行方式与UNKNOWN语义。"],
    ["*.schema.json","JSON交互与媒体对象验证。","JSON Schema校验、必填与additionalProperties策略。"],
    ["interface_catalog.json","Owner、route、操作、请求响应摘要与故障语义。","28个接口ID唯一且文档引用完整。"]
  ],[115,220,125],{fontSize:16});
  children.push(h2("8.1 变更顺序"));
  ["提交ADR与兼容影响分析。","先修改机器可读Schema和接口目录。","更新提供方、消费方与跨语言黄金样例。","执行故障、安全和回滚合同测试。","同步受影响独立分册与接口视图，保留历史版本。"].forEach((s,i)=>children.push(step(String(i+1).padStart(2,"0"),s)));
  children.push(h1("九、合同验收清单"));
  addBullets([
    "28个逻辑接口编号唯一，IF-01～IF-21保持原义，IF-22～IF-28只用于媒体扩展。",
    "所有跨层Command、Transfer和Control均具备身份、租户、Trace、版本、预算、deadline、幂等与取消语义。",
    "UNKNOWN在三种语言、同步、异步和流式路径均保持独立，未对账不自动重放或补偿。",
    "Decision、Approval、Candidate、Evidence和Release均绑定不可变摘要与版本。",
    "媒体二进制不进入通用Envelope，MediaRef访问需用途、摘要和范围授权。",
    "合同、模块文档、测试和接口目录一致，无占位字段或私有旁路语义。"
  ]);
}

if(docKey==="shared") buildShared(); else buildLayer();
const doc=new Document({
  creator:"Kimi",title:docTitle,description:`生产级自进化Agent ${docTitle}`,
  features:{updateFields:true},
  numbering:{config:[{reference:"bullet-list",levels:[{level:0,format:LevelFormat.BULLET,text:"•",alignment:AlignmentType.LEFT,style:{paragraph:{indent:{left:420,hanging:220}}}}]}]},
  styles:{default:{document:{run:{font:bodyFont,size:21,color:palette.dark},paragraph:{spacing:{after:130,line:275}}}}},
  sections:[{properties:{page:{margin:{top:850,bottom:800,left:850,right:850}}},
    headers:{default:new Header({children:[para(run(`生产级自进化 Agent｜${docTitle}`,{font:headFont,size:16,color:palette.light}),{alignment:AlignmentType.CENTER,spacing:{after:0}})]})},
    footers:{default:new Footer({children:[para(new TextRun({children:[PageNumber.CURRENT],font:bodyFont,size:18,color:palette.light}),{alignment:AlignmentType.CENTER,spacing:{after:0}})]})},
    children}]
});
fs.writeFileSync(outputPath,await Packer.toBuffer(doc));
