# 生产级自进化 Agent：三张辅助视图 Mermaid 源码
本文档汇总项目文档中的三张辅助视图，保持双闭环总体主干不变。代码块可直接复制到支持 Mermaid 的编辑器中继续修改。
- 信任协议视图：B1～B5、Γ 合同、PDP／PEP 与 E1～E3。
- 环境发布视图：E0～E5、独立评测、发布门禁、止损与回滚。
- 模块接口视图：IF-01～IF-21、双闭环方向与模块 Owner。

## 一、信任协议视图

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Arial, Microsoft YaHei, sans-serif","fontSize":"20px","lineColor":"#65767C","edgeLabelBackground":"#FFFFFF","primaryTextColor":"#24353A"}}}%%
flowchart TB
  U["用户／业务系统<br/>API · Webhook · Event · Session"]
  B1["B1 接入 PEP<br/>认证 · 租户 · 意图 · TaskContract"]
  R["L1＋L2＋L3 Agent 运行域<br/>模型上下文 · 执行内核 · 能力资产"]
  B2["B2 工具 PEP<br/>能力范围 · 输入输出合同"]
  B3["B3 执行 PEP<br/>真实动作 · 幂等 · 副作用"]
  B4["B4 委派 PEP<br/>权限衰减 · 预算守恒 · 取消传播"]
  T["外部工具／知识环境<br/>MCP · Tool API · Web · RAG"]
  X["L0 执行与真实环境<br/>Sandbox · SecretBroker · SideEffectGateway"]
  P["对等 Agent<br/>A2A DelegationContext"]

  REG["L4 ContractRegistry<br/>Γ=(T,A,C,S) · 合同版本 · policy_hash"]
  PDP["L4 PDP｜集中策略决策<br/>ALLOW · CONSTRAINTS · APPROVAL · DENY"]
  PEP["分布式策略执行<br/>在实际调用与动作前强制 Decision"]
  L5["L5 BoundaryEvent<br/>来源链 · 决策 · 副作用 · 因果 DAG"]
  L7["L7 候选生成<br/>只有提案权"]
  L6["L6 独立评测<br/>签名改善证据"]
  L8["L8 发布治理<br/>唯一发布与暴露控制"]

  U -->|"IF-01 TaskSubmission"| B1
  B1 --> R
  R --> B2 -->|"MCP／Tool Protocol"| T
  R --> B3 -->|"IF-07 ActionExecute"| X
  R <--> B4 <--> P
  T -. "B5｜外部内容＝数据；保留来源与信任" .-> R
  REG --> PDP --> PEP
  B1 -. "DecisionRequest" .-> PDP
  PEP -. "强制 B2／B3／B4" .-> B2
  PEP -.-> B3
  PEP -.-> B4
  B1 & PEP & R -. "审计事件" .-> L5
  L5 -->|"E1 ExperienceBatch"| L7
  L7 -->|"E2 SealedCandidate"| L6
  L6 -->|"SignedEvidence"| L8
  L8 -->|"E3 SignedRelease"| R

  classDef prod fill:#EAF1F1,stroke:#355C60,color:#24353A,stroke-width:1.2px;
  classDef trust fill:#FBF3E8,stroke:#9A6B35,color:#24353A,stroke-width:1.2px;
  classDef data fill:#EBF3EF,stroke:#4E7167,color:#24353A,stroke-width:1.2px;
  classDef ext fill:#FFFFFF,stroke:#789097,color:#24353A;
  class R,X prod;
  class REG,PDP,PEP,B1,B2,B3,B4 trust;
  class L5,L7,L6,L8 data;
  class U,T,P ext;
```

## 二、环境发布视图

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Arial, Microsoft YaHei, sans-serif","fontSize":"20px","lineColor":"#65767C","edgeLabelBackground":"#FFFFFF","primaryTextColor":"#24353A"}}}%%
flowchart TB
  L7["L7 封印候选 SealedCandidate<br/>不可变哈希 · 依赖锁定 · 资源上限<br/>只提案，不批准、不发布"]

  subgraph OFF["离线保证｜L0 提供环境机制；L6 独立实验、判定并签署证据"]
    direction LR
    E0["E0 静态测试<br/>G0：合同与安全"]
    E1["E1 录制回放<br/>G1：行为回归"]
    E2["E2 服务虚拟化沙箱<br/>G2：韧性与边界"]
    E3["E3 高保真影子环境<br/>G3：有效性与保真度"]
    E0 -->|通过| E1 -->|通过| E2 -->|通过| E3
  end

  G{"L8 发布门禁<br/>证据签名、环境匹配、审批与回滚计划"}
  subgraph ONLINE["受控在线暴露｜只有 L8 能改变暴露范围；L5 持续监控"]
    direction LR
    E4["E4 在线影子<br/>G4：只观察、在线对比"]
    E5["E5 小流量灰度<br/>G5：SLO／风险／预算"]
    A["ACTIVE 生产生效<br/>保留上一安全版本"]
    E4 -->|授权扩量| E5 -->|授权生效| A
  end

  REJ["REJECTED／STOPPED<br/>退回候选；保留失败证据"]
  RB["STOPPING／ROLLING_BACK／ROLLED_BACK<br/>先止损，再恢复上一安全版本<br/>处理状态、记忆、缓存与副作用"]
  L5["L5 经验沉淀<br/>汇总 OutcomeEvent 与复盘证据<br/>IF-13 ExperienceExport → 下一轮 L7｜E1"]

  L7 -->|"IF-15 CandidateSubmit｜E2"| OFF
  OFF -->|"IF-16 证据＋IF-17 申请"| G
  G -->|"SignedRelease｜E3"| ONLINE
  G -->|拒绝| REJ
  OFF -. "E0～E3 任一门禁失败" .-> REJ
  ONLINE -. "IF-19 止损／IF-20 回滚" .-> RB
  ONLINE -->|"IF-09 OutcomeEvent"| L5
  RB -. "复盘事件" .-> L5

  classDef candidate fill:#F4F6F6,stroke:#65767C,color:#24353A,stroke-width:1.2px;
  classDef eval fill:#EBF3EF,stroke:#4E7167,color:#24353A,stroke-width:1.2px;
  classDef govern fill:#FBF3E8,stroke:#9A6B35,color:#24353A,stroke-width:1.2px;
  classDef live fill:#EAF1F1,stroke:#355C60,color:#24353A,stroke-width:1.2px;
  classDef stop fill:#F8ECE8,stroke:#9B5E4A,color:#24353A,stroke-width:1.2px;
  class L7 candidate;
  class E0,E1,E2,E3 eval;
  class G govern;
  class E4,E5,A,L5 live;
  class REJ,RB stop;
  style OFF fill:#F7FAF8,stroke:#AFC2B9,color:#24353A
  style ONLINE fill:#F7FAFA,stroke:#AFC2C2,color:#24353A
```

## 三、模块接口视图

```mermaid
%%{init: {"theme":"base","themeVariables":{"fontFamily":"Arial, Microsoft YaHei, sans-serif","fontSize":"20px","lineColor":"#65767C","edgeLabelBackground":"#FFFFFF","primaryTextColor":"#24353A"}}}%%
flowchart TB
  subgraph PROD["A｜生产运行闭环"]
    direction TB
    U["用户／业务系统"]
    AC["Access 接入｜R03"]
    L2["L2 执行内核｜R03<br/>TaskManager · Planner · Recovery"]
    L1["L1 模型与上下文｜R04<br/>Gateway · Router · Snapshot"]
    L3["L3 能力资产｜R05<br/>Registry · MCP · Memory"]
    L0["L0 基础设施与执行｜R09<br/>Sandbox · SideEffect · StateStore"]
    T["外部工具／知识环境"]
    P["对等 Agent"]
    H["人工审批／接管"]
    U -->|"IF-01 Submit"| AC -->|"IF-02 Control"| L2
    L2 -->|"IF-03 Inference＋IF-04 Context"| L1
    L2 -->|"IF-05 Capability＋IF-10 Memory"| L3
    L3 <-->|"IF-06 ToolProtocol｜B2"| T
    L2 -->|"IF-07 ActionExecute｜B3"| L0
    L2 <-->|"IF-11 Delegation｜B4"| P
    L2 -->|"IF-12 HumanHandoff"| H
  end

  L4["L4 生产信任层｜R06<br/>ContractRegistry · PDP · PEP"]
  L5["L5 经验与可观测性｜R07<br/>Trace · BoundaryEvent · Dataset"]
  AUD["审计／治理方"]

  subgraph EVO["B｜受控进化闭环"]
    direction LR
    L7["L7 自进化引擎｜R10<br/>CandidateFactory · Optimizer"]
    L6["L6 独立评测与保证｜R08<br/>Evaluator · EvidenceSigner"]
    L8["L8 发布与自治治理｜R09<br/>ReleaseGate · Exposure · Rollback"]
    L7 -->|"IF-15 CandidateSubmit｜E2"| L6
    L6 -->|"IF-16 EvalEvidence"| L8
  end

  L2 <-. "IF-08 Policy（各 PEP）" .-> L4
  L2 -->|"IF-09 Telemetry（各层）"| L5
  L5 -->|"IF-13 ExperienceExport｜E1"| L7
  L5 -->|"IF-14 EvalDataRelease"| L6
  L7 -->|"IF-17 ReleaseRequest"| L8
  L8 -->|"IF-18 Deploy＋IF-20 Rollback｜E3"| L2
  L8 -->|"IF-19 ExposureControl"| L0
  AUD -->|"IF-21 AuditQuery（只读）"| L5
  AUD -->|"IF-21 AuditQuery（只读）"| L8

  classDef prod fill:#EAF1F1,stroke:#355C60,color:#24353A,stroke-width:1.2px;
  classDef trust fill:#FBF3E8,stroke:#9A6B35,color:#24353A,stroke-width:1.2px;
  classDef data fill:#EBF3EF,stroke:#4E7167,color:#24353A,stroke-width:1.2px;
  classDef ext fill:#FFFFFF,stroke:#789097,color:#24353A;
  class AC,L2,L1,L3,L0 prod;
  class L4,L8 trust;
  class L5,L7,L6 data;
  class U,T,P,H,AUD ext;
  style PROD fill:#F7FAFA,stroke:#AFC2C2,color:#24353A
  style EVO fill:#F7FAF8,stroke:#AFC2B9,color:#24353A
```

## 同步规则

图与实现发生冲突时，先提交架构决策与接口变更，经过评审后同步更新图、合同、任务和测试；不得直接改图掩盖实现偏差。
