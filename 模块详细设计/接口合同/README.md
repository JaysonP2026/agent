# 生产级自进化 Agent 接口合同源文件

本目录是11册独立详细设计文档的机器可读合同基线，不与原总体文档混合。

## 文件职责

- `common.proto`：Envelope、Decision、StandardError、ActionSpec、ExecutionResult、UNKNOWN与共享Profile。
- `agent_interfaces.proto`：IF-01～IF-21逻辑服务及RPC操作。
- `media.proto`：MediaRef、MediaJob、Stream、媒体血缘与证据位置。
- `media_interfaces.proto`：IF-22～IF-28逻辑服务及RPC操作。
- `common.schema.json`：共享JSON对象验证，包含UNKNOWN的条件约束。
- `media.schema.json`：媒体对象、作业与血缘验证。
- `interface_catalog.json`：28个接口的Owner、调用关系、操作、字段摘要与故障语义。

## 使用约束

`OperationRequest.payload`使用`google.protobuf.Any`，具体业务对象由Envelope中的`message_type`与`schema_version`选择版本化Schema；核心副作用对象ActionSpec、ExecutionResult、Decision保持强类型。不得以Any为理由省略具体业务Schema、合同测试或未知高风险字段检查。

接口变更顺序：ADR与兼容分析→机器合同→提供方与消费方→跨语言黄金样例→故障与安全测试→受影响独立分册。禁止复用Protobuf字段编号，禁止把UNKNOWN映射为普通失败后自动重试。

IF-01～IF-21保持原有语义；IF-22～IF-28是多模态扩展。签名只证明对象完整、来源明确且未被替换，不证明候选或媒体内容安全有效。
