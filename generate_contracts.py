import json, os
base='/mnt/agents/output/work_module_design/design_data.json'
out='/mnt/agents/output/模块详细设计/接口合同'
d=json.load(open(base,encoding='utf-8'))
os.makedirs(out,exist_ok=True)
common=r'''syntax = "proto3";
package agent.v1;

import "google/protobuf/any.proto";
import "google/protobuf/timestamp.proto";

// Shared result semantics. UNKNOWN is never a synonym for FAILURE.
enum ResultStatus {
  RESULT_STATUS_UNSPECIFIED = 0;
  SUCCESS = 1;
  FAILURE = 2;
  UNKNOWN = 3;
}

enum DecisionType {
  DECISION_TYPE_UNSPECIFIED = 0;
  ALLOW = 1;
  ALLOW_WITH_CONSTRAINTS = 2;
  SANITIZE = 3;
  QUARANTINE = 4;
  REQUIRE_APPROVAL = 5;
  DENY = 6;
}

enum ErrorClass {
  ERROR_CLASS_UNSPECIFIED = 0;
  VALIDATION = 1;
  AUTH = 2;
  RATE_LIMIT = 3;
  TRANSIENT = 4;
  PERMANENT = 5;
  CONFLICT = 6;
  UNKNOWN = 7;
}

enum ExecutionMode {
  EXECUTION_MODE_UNSPECIFIED = 0;
  SYNC = 1;
  JOB = 2;
  STREAM = 3;
}

enum EffectClass {
  EFFECT_CLASS_UNSPECIFIED = 0;
  READ_ONLY = 1;
  DERIVED_ARTIFACT = 2;
  EXTERNAL_EGRESS = 3;
  EXTERNAL_PUBLISH = 4;
  REAL_WORLD_ACTION = 5;
}

message ResourceBudget {
  int64 remaining_time_ms = 1;
  int64 remaining_tokens = 2;
  double remaining_cost = 3;
  int32 remaining_tools = 4;
  int32 remaining_depth = 5;
  int64 remaining_gpu_ms = 6;
  int64 remaining_media_seconds = 7;
  int64 remaining_frames = 8;
  int64 remaining_bytes = 9;
  int64 remaining_storage_bytes = 10;
  int64 remaining_bandwidth_bytes = 11;
}

message ExecutionProfile {
  ExecutionMode mode = 1;
  bool progress_supported = 2;
  bool cancellation_supported = 3;
  bool reconciliation_required = 4;
  string expected_duration_range = 5;
}

message EffectProfile {
  EffectClass effect_class = 1;
  string credential_class = 2;
  string output_sink = 3;
  string data_egress_class = 4;
  string data_residency = 5;
}

message ContractRef {
  string interface_id = 1;
  string contract_id = 2;
  string contract_version = 3;
  string policy_hash = 4;
}

message Envelope {
  string message_id = 1;
  string message_type = 2;
  string schema_version = 3;
  google.protobuf.Timestamp occurred_at = 4;
  string trace_id = 5;
  string span_id = 6;
  string parent_span_id = 7;
  string causation_id = 8;
  string correlation_id = 9;
  string actor_id = 10;
  string tenant_id = 11;
  string delegation_chain_ref = 12;
  string authn_context_ref = 13;
  string task_id = 14;
  string attempt_id = 15;
  string agent_version = 16;
  string environment = 17;
  ContractRef contract = 18;
  google.protobuf.Timestamp deadline = 19;
  string idempotency_key = 20;
  string retry_policy = 21;
  string cancel_token = 22;
  string consistency_token = 23;
  ResourceBudget budget = 24;
  string classification = 25;
  string provenance_ref = 26;
  string retention = 27;
  string residency = 28;
  string purpose_lease = 29;
  google.protobuf.Any payload = 30;
}

message StandardError {
  string code = 1;
  ErrorClass error_class = 2;
  bool retryable = 3;
  int64 retry_after_ms = 4;
  string owner = 5;
  string evidence_ref = 6;
  string recovery_action = 7;
  string required_permission = 8;
  string message = 9;
}

message Decision {
  string decision_ref = 1;
  DecisionType type = 2;
  string actor_id = 3;
  string tenant_id = 4;
  string action_hash = 5;
  string resource = 6;
  string environment = 7;
  string policy_hash = 8;
  string contract_version = 9;
  google.protobuf.Timestamp expires_at = 10;
  google.protobuf.Any constraints = 11;
  string evidence_ref = 12;
}

message ApprovalGrant {
  string grant_ref = 1;
  string action_hash = 2;
  string resource = 3;
  string tenant_id = 4;
  string environment = 5;
  string scope = 6;
  string approver_id = 7;
  int32 allowed_uses = 8;
  google.protobuf.Timestamp expires_at = 9;
  string evidence_ref = 10;
}

message ActionSpec {
  string action_id = 1;
  string action_hash = 2;
  string effect_key = 3;
  string action_type = 4;
  string resource = 5;
  google.protobuf.Any parameters = 6;
  string environment = 7;
  string decision_ref = 8;
  string approval_ref = 9;
  string compensation_spec_ref = 10;
  google.protobuf.Timestamp deadline = 11;
}

message ExecutionResult {
  string execution_id = 1;
  string attempt_id = 2;
  string effect_key = 3;
  ResultStatus status = 4;
  string authoritative_status = 5;
  string receipt_ref = 6;
  string external_request_id = 7;
  bool automatic_retry_permitted = 8;
  bool reconciliation_required = 9;
  google.protobuf.Timestamp reconciliation_deadline = 10;
  StandardError error = 11;
}

message ReconciliationResult {
  string effect_key = 1;
  ResultStatus status = 2;
  string authoritative_status = 3;
  string external_state_ref = 4;
  google.protobuf.Timestamp reconciled_at = 5;
  bool human_required = 6;
  StandardError error = 7;
}

message OperationRequest {
  Envelope envelope = 1;
  string object_id = 2;
  string object_revision = 3;
  google.protobuf.Any payload = 4;
}

message OperationResponse {
  ResultStatus status = 1;
  string object_id = 2;
  string object_revision = 3;
  string operation_id = 4;
  google.protobuf.Any payload = 5;
  StandardError error = 6;
}
'''
open(os.path.join(out,'common.proto'),'w',encoding='utf-8').write(common)

service_names={
'IF-01':('TaskSubmissionService',['SubmitTask']),
'IF-02':('TaskControlService',['PauseTask','CancelTask','ResumeTask']),
'IF-03':('ModelInferenceService',['Infer']),
'IF-04':('ContextResolveService',['ResolveContext']),
'IF-05':('CapabilityInvokeService',['InvokeCapability']),
'IF-06':('ToolProtocolService',['CallTool','GetToolResult']),
'IF-07':('ActionExecuteService',['ExecuteAction','ReconcileAction']),
'IF-08':('PolicyDecideService',['Decide']),
'IF-09':('TelemetryEmitService',['EmitEvents']),
'IF-10':('MemoryAccessService',['ReadMemory','ProposeWrite','Revoke']),
'IF-11':('DelegationService',['Delegate','CancelDelegation']),
'IF-12':('HumanHandoffService',['RequestIntervention','ResolveIntervention']),
'IF-13':('ExperienceExportService',['ExportExperience']),
'IF-14':('EvalDataReleaseService',['ReleaseEvalData']),
'IF-15':('CandidateSubmitService',['SubmitCandidate']),
'IF-16':('EvalEvidenceService',['SubmitEvidence']),
'IF-17':('ReleaseRequestService',['RequestRelease']),
'IF-18':('DeployVersionService',['DeployVersion']),
'IF-19':('ExposureControlService',['Shadow','Canary','Expand','Stop']),
'IF-20':('RollbackCompensateService',['Rollback','Compensate']),
'IF-21':('AuditQueryService',['QueryAudit']),
'IF-22':('MediaIngestService',['IngestMedia','CompleteUpload']),
'IF-23':('MediaAccessGrantService',['GrantMediaAccess']),
'IF-24':('MediaProcessService',['SubmitMediaJob','GetMediaJob','CancelMediaJob']),
'IF-25':('MediaStreamService',['OpenStream','PushChunk','CloseStream','CancelStream']),
'IF-26':('MediaLineageEmitService',['EmitMediaLineage']),
'IF-27':('MultimodalRetrieveService',['Retrieve']),
'IF-28':('MediaEvaluateService',['EvaluateMedia']),
}

def services(ids,import_media=False):
    lines=['syntax = "proto3";','package agent.v1;','','import "common.proto;'.replace('common.proto;','common.proto"'),'import "google/protobuf/any.proto";']
    if import_media: lines.append('import "media.proto";')
    lines.append('')
    for iid in ids:
        svc,ops=service_names[iid]
        lines.append(f'// {iid}: logical contract; payload uses the versioned schema named in Envelope.')
        lines.append(f'service {svc} {{')
        for op in ops:
            if iid=='IF-07' and op=='ExecuteAction':
                lines.append(f'  rpc {op}(ActionSpec) returns (ExecutionResult);')
            elif iid=='IF-07' and op=='ReconcileAction':
                lines.append(f'  rpc {op}(OperationRequest) returns (ReconciliationResult);')
            elif iid=='IF-08' and op=='Decide':
                lines.append(f'  rpc {op}(OperationRequest) returns (Decision);')
            else:
                lines.append(f'  rpc {op}(OperationRequest) returns (OperationResponse);')
        lines.append('}')
        lines.append('')
    return '\n'.join(lines)
open(os.path.join(out,'agent_interfaces.proto'),'w',encoding='utf-8').write(services([f'IF-{i:02d}' for i in range(1,22)]))

media=r'''syntax = "proto3";
package agent.v1;

import "common.proto";
import "google/protobuf/any.proto";
import "google/protobuf/timestamp.proto";

enum Modality {
  MODALITY_UNSPECIFIED = 0;
  TEXT = 1;
  IMAGE = 2;
  AUDIO = 3;
  VIDEO = 4;
  DOCUMENT = 5;
  BINARY = 6;
}

message MediaRef {
  string media_id = 1;
  string content_digest = 2;
  Modality modality = 3;
  string mime_type = 4;
  string codec = 5;
  int64 byte_size = 6;
  int64 duration_ms = 7;
  int32 width = 8;
  int32 height = 9;
  double frame_rate = 10;
  int32 sample_rate = 11;
  int32 channels = 12;
  string provenance_manifest_digest = 13;
  string classification = 14;
  string purpose_lease = 15;
  string retention = 16;
}

message MediaTimeRange {
  int64 start_ms = 1;
  int64 end_ms = 2;
  int64 frame_start = 3;
  int64 frame_end = 4;
}

message BoundingBox {
  double x = 1;
  double y = 2;
  double width = 3;
  double height = 4;
  int64 frame_number = 5;
}

message MediaJobSpec {
  string media_job_id = 1;
  repeated MediaRef input_refs = 2;
  string pipeline_version = 3;
  ExecutionProfile execution_profile = 4;
  EffectProfile effect_profile = 5;
  ResourceBudget budget = 6;
  string idempotency_key = 7;
  string output_sink = 8;
}

message MediaJobState {
  string media_job_id = 1;
  string attempt_id = 2;
  string state = 3;
  int32 progress_percent = 4;
  repeated MediaRef derived_refs = 5;
  ResultStatus outcome = 6;
  bool reconciliation_required = 7;
  string provider_request_id = 8;
  StandardError error = 9;
}

message StreamSpec {
  string stream_id = 1;
  Modality modality = 2;
  string codec_profile = 3;
  string clock_policy = 4;
  string backpressure_policy = 5;
  ResourceBudget budget = 6;
  string resume_token = 7;
}

message StreamChunk {
  string stream_id = 1;
  int64 sequence = 2;
  MediaRef chunk_ref = 3;
  google.protobuf.Timestamp media_timestamp = 4;
  string checksum = 5;
}

message StreamAck {
  string stream_id = 1;
  int64 acknowledged_sequence = 2;
  int64 watermark = 3;
  string backpressure_signal = 4;
  bool final_result = 5;
  StandardError error = 6;
}

message MediaLineage {
  string lineage_ref = 1;
  repeated MediaRef source_refs = 2;
  string transform = 3;
  string processor_version = 4;
  string parameters_digest = 5;
  string output_digest = 6;
  string provenance_manifest_digest = 7;
  string c2pa_manifest_ref = 8;
}

message EvidenceLocation {
  MediaRef media_ref = 1;
  MediaTimeRange time_range = 2;
  BoundingBox bbox = 3;
  string source_index = 4;
  string index_version = 5;
  double score = 6;
}
'''
open(os.path.join(out,'media.proto'),'w',encoding='utf-8').write(media)
open(os.path.join(out,'media_interfaces.proto'),'w',encoding='utf-8').write(services([f'IF-{i:02d}' for i in range(22,29)],True))

common_schema={
 '$schema':'https://json-schema.org/draft/2020-12/schema','$id':'agent.v1.common.schema.json','title':'Agent shared contracts','type':'object',
 '$defs':{
  'ResultStatus':{'type':'string','enum':['SUCCESS','FAILURE','UNKNOWN']},
  'ErrorClass':{'type':'string','enum':['VALIDATION','AUTH','RATE_LIMIT','TRANSIENT','PERMANENT','CONFLICT','UNKNOWN']},
  'ResourceBudget':{'type':'object','additionalProperties':False,'properties':{k:{'type':'number','minimum':0} for k in ['remaining_time_ms','remaining_tokens','remaining_cost','remaining_tools','remaining_depth','remaining_gpu_ms','remaining_media_seconds','remaining_frames','remaining_bytes','remaining_storage_bytes','remaining_bandwidth_bytes']}},
  'ExecutionProfile':{'type':'object','additionalProperties':False,'required':['mode','reconciliation_required'],'properties':{'mode':{'type':'string','enum':['SYNC','JOB','STREAM']},'progress_supported':{'type':'boolean'},'cancellation_supported':{'type':'boolean'},'reconciliation_required':{'type':'boolean'},'expected_duration_range':{'type':'string'}}},
  'EffectProfile':{'type':'object','additionalProperties':False,'required':['effect_class','output_sink'],'properties':{'effect_class':{'type':'string','enum':['READ_ONLY','DERIVED_ARTIFACT','EXTERNAL_EGRESS','EXTERNAL_PUBLISH','REAL_WORLD_ACTION']},'credential_class':{'type':'string'},'output_sink':{'type':'string'},'data_egress_class':{'type':'string'},'data_residency':{'type':'string'}}},
  'ContractRef':{'type':'object','additionalProperties':False,'required':['interface_id','contract_version'],'properties':{'interface_id':{'type':'string','pattern':'^IF-[0-9]{2}$'},'contract_id':{'type':'string'},'contract_version':{'type':'string'},'policy_hash':{'type':'string'}}},
  'Envelope':{'type':'object','additionalProperties':False,'required':['message_id','message_type','schema_version','trace_id','tenant_id','environment','contract','deadline'],'properties':{
   'message_id':{'type':'string','minLength':1},'message_type':{'type':'string','minLength':1},'schema_version':{'type':'string'},'occurred_at':{'type':'string','format':'date-time'},'trace_id':{'type':'string'},'span_id':{'type':'string'},'parent_span_id':{'type':'string'},'causation_id':{'type':'string'},'correlation_id':{'type':'string'},'actor_id':{'type':'string'},'tenant_id':{'type':'string'},'delegation_chain_ref':{'type':'string'},'authn_context_ref':{'type':'string'},'task_id':{'type':'string'},'attempt_id':{'type':'string'},'agent_version':{'type':'string'},'environment':{'type':'string','enum':['production','online_shadow','shadow','replay','evaluation','test']},'contract':{'$ref':'#/$defs/ContractRef'},'deadline':{'type':'string','format':'date-time'},'idempotency_key':{'type':'string'},'retry_policy':{'type':'string'},'cancel_token':{'type':'string'},'consistency_token':{'type':'string'},'budget':{'$ref':'#/$defs/ResourceBudget'},'classification':{'type':'string'},'provenance_ref':{'type':'string'},'retention':{'type':'string'},'residency':{'type':'string'},'purpose_lease':{'type':'string'},'media_refs':{'type':'array','items':{'type':'string'}},'payload':{'type':'object'}}},
  'StandardError':{'type':'object','additionalProperties':False,'required':['code','class','retryable','owner'],'properties':{'code':{'type':'string'},'class':{'$ref':'#/$defs/ErrorClass'},'retryable':{'type':'boolean'},'retry_after':{'type':'string'},'owner':{'type':'string'},'evidence_ref':{'type':'string'},'recovery_hint':{'type':'object'},'message':{'type':'string'}}},
  'Decision':{'type':'object','additionalProperties':False,'required':['decision_ref','type','action_hash','tenant_id','environment','policy_hash','expires_at'],'properties':{'decision_ref':{'type':'string'},'type':{'type':'string','enum':['ALLOW','ALLOW_WITH_CONSTRAINTS','SANITIZE','QUARANTINE','REQUIRE_APPROVAL','DENY']},'action_hash':{'type':'string'},'tenant_id':{'type':'string'},'resource':{'type':'string'},'environment':{'type':'string'},'policy_hash':{'type':'string'},'contract_version':{'type':'string'},'expires_at':{'type':'string','format':'date-time'},'constraints':{'type':'object'},'evidence_ref':{'type':'string'}}},
  'ActionSpec':{'type':'object','additionalProperties':False,'required':['action_id','action_hash','effect_key','resource','environment'],'properties':{'action_id':{'type':'string'},'action_hash':{'type':'string'},'effect_key':{'type':'string'},'action_type':{'type':'string'},'resource':{'type':'string'},'parameters':{'type':'object'},'environment':{'type':'string'},'decision_ref':{'type':'string'},'approval_ref':{'type':'string'},'compensation_spec_ref':{'type':'string'},'deadline':{'type':'string','format':'date-time'}}},
  'ExecutionResult':{'type':'object','additionalProperties':False,'required':['execution_id','attempt_id','effect_key','status','automatic_retry_permitted','reconciliation_required'],'properties':{'execution_id':{'type':'string'},'attempt_id':{'type':'string'},'effect_key':{'type':'string'},'status':{'$ref':'#/$defs/ResultStatus'},'authoritative_status':{'type':'string','enum':['COMMITTED','NOT_COMMITTED','UNKNOWN','PENDING']},'receipt_ref':{'type':'string'},'external_request_id':{'type':'string'},'automatic_retry_permitted':{'type':'boolean'},'reconciliation_required':{'type':'boolean'},'reconciliation_deadline':{'type':'string','format':'date-time'},'error':{'$ref':'#/$defs/StandardError'}},'allOf':[{'if':{'properties':{'status':{'const':'UNKNOWN'}}},'then':{'properties':{'automatic_retry_permitted':{'const':False},'reconciliation_required':{'const':True}}}}]}
 },'oneOf':[{'$ref':'#/$defs/Envelope'},{'$ref':'#/$defs/Decision'},{'$ref':'#/$defs/ActionSpec'},{'$ref':'#/$defs/ExecutionResult'},{'$ref':'#/$defs/StandardError'}]
}
open(os.path.join(out,'common.schema.json'),'w',encoding='utf-8').write(json.dumps(common_schema,ensure_ascii=False,indent=2))

media_schema={
 '$schema':'https://json-schema.org/draft/2020-12/schema','$id':'agent.v1.media.schema.json','title':'Agent media contracts','type':'object',
 '$defs':{
  'MediaRef':{'type':'object','additionalProperties':False,'required':['media_id','content_digest','modality','mime_type'],'properties':{'media_id':{'type':'string'},'content_digest':{'type':'string','pattern':'^sha256:[a-f0-9]{64}$'},'modality':{'type':'string','enum':['TEXT','IMAGE','AUDIO','VIDEO','DOCUMENT','BINARY']},'mime_type':{'type':'string'},'codec':{'type':'string'},'byte_size':{'type':'integer','minimum':0},'duration_ms':{'type':'integer','minimum':0},'width':{'type':'integer','minimum':0},'height':{'type':'integer','minimum':0},'frame_rate':{'type':'number','minimum':0},'sample_rate':{'type':'integer','minimum':0},'channels':{'type':'integer','minimum':0},'provenance_manifest_digest':{'type':'string'},'classification':{'type':'string'},'purpose_lease':{'type':'string'},'retention':{'type':'string'}}},
  'MediaTimeRange':{'type':'object','additionalProperties':False,'required':['start_ms','end_ms'],'properties':{'start_ms':{'type':'integer','minimum':0},'end_ms':{'type':'integer','minimum':0},'frame_start':{'type':'integer','minimum':0},'frame_end':{'type':'integer','minimum':0}}},
  'MediaJobSpec':{'type':'object','additionalProperties':False,'required':['input_refs','pipeline_version','execution_profile','effect_profile','budget','idempotency_key','output_sink'],'properties':{'media_job_id':{'type':'string'},'input_refs':{'type':'array','minItems':1,'items':{'$ref':'#/$defs/MediaRef'}},'pipeline_version':{'type':'string'},'execution_profile':{'$ref':'common.schema.json#/$defs/ExecutionProfile'},'effect_profile':{'$ref':'common.schema.json#/$defs/EffectProfile'},'budget':{'$ref':'common.schema.json#/$defs/ResourceBudget'},'idempotency_key':{'type':'string'},'output_sink':{'type':'string'}}},
  'MediaJobState':{'type':'object','additionalProperties':False,'required':['media_job_id','attempt_id','state','outcome','reconciliation_required'],'properties':{'media_job_id':{'type':'string'},'attempt_id':{'type':'string'},'state':{'type':'string','enum':['RECEIVED','VALIDATING','QUEUED','RUNNING','SUCCEEDED','FAILED','UNKNOWN','CANCELLING','CANCELLED','RECONCILING','HUMAN_REQUIRED']},'progress_percent':{'type':'integer','minimum':0,'maximum':100},'derived_refs':{'type':'array','items':{'$ref':'#/$defs/MediaRef'}},'outcome':{'$ref':'common.schema.json#/$defs/ResultStatus'},'reconciliation_required':{'type':'boolean'},'provider_request_id':{'type':'string'},'error':{'$ref':'common.schema.json#/$defs/StandardError'}}},
  'MediaLineage':{'type':'object','additionalProperties':False,'required':['lineage_ref','source_refs','transform','processor_version','output_digest'],'properties':{'lineage_ref':{'type':'string'},'source_refs':{'type':'array','minItems':1,'items':{'$ref':'#/$defs/MediaRef'}},'transform':{'type':'string'},'processor_version':{'type':'string'},'parameters_digest':{'type':'string'},'output_digest':{'type':'string'},'provenance_manifest_digest':{'type':'string'},'c2pa_manifest_ref':{'type':'string'}}},
  'EvidenceLocation':{'type':'object','additionalProperties':False,'required':['media_ref','source_index','index_version'],'properties':{'media_ref':{'$ref':'#/$defs/MediaRef'},'time_range':{'$ref':'#/$defs/MediaTimeRange'},'bbox':{'type':'object'},'source_index':{'type':'string'},'index_version':{'type':'string'},'score':{'type':'number'}}}
 },'oneOf':[{'$ref':'#/$defs/MediaRef'},{'$ref':'#/$defs/MediaJobSpec'},{'$ref':'#/$defs/MediaJobState'},{'$ref':'#/$defs/MediaLineage'},{'$ref':'#/$defs/EvidenceLocation'}]
}
open(os.path.join(out,'media.schema.json'),'w',encoding='utf-8').write(json.dumps(media_schema,ensure_ascii=False,indent=2))

catalog={'schema_version':'1.0','architecture':'双闭环＋九层；多模态为跨层扩展','interfaces':[], 'invariants':{'unknown':'副作用UNKNOWN未对账前禁止自动重试与盲目补偿','separation':'L7提案、L6独立评价、L8发布','media':'模态、执行方式、副作用与数据流向分别建模'}}
for item in d['interfaces']+d['media_interfaces']:
    svc,ops=service_names[item['id']]
    catalog['interfaces'].append({**item,'service':svc,'rpc_operations':ops,'schema':'media_interfaces.proto' if int(item['id'].split('-')[1])>=22 else 'agent_interfaces.proto'})
open(os.path.join(out,'interface_catalog.json'),'w',encoding='utf-8').write(json.dumps(catalog,ensure_ascii=False,indent=2))

readme='''# 生产级自进化 Agent 接口合同源文件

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
'''
open(os.path.join(out,'README.md'),'w',encoding='utf-8').write(readme)
print('generated',sorted(os.listdir(out)))
