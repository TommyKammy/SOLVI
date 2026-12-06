---
project: SOLVI
doc_id: "ROOT-MANIFEST"
title: "SOLVI Vault Manifest"
category: "ROOT"
type: "manifest"
status: "accepted"
version: "0.15.35"
created: "2026-07-27"
updated: "2026-12-06"
owner: "SOLVI Product Team"
tags: ["manifest"]
source_of_truth: true
implementation_status: "not-started"
---

# SOLVI Vault Manifest

## 対象範囲

- **対象**: 本Vault直下のすべてのファイル(Markdown・画像・SVG・HTML)。`assets/`配下を含む。
- **対象外**: `MANIFEST.md`自身、`.git/`、`.claude/`(ツールのローカル設定)、`.DS_Store`。
- **配布時**: 対象外のものはZIP/リポジトリへ含めない。

## 再生成の手順

Vault直下で以下を実行し、本ファイルの表を置き換える(パス順にソートすること)。

```bash
find . -type f ! -path './.git/*' ! -path './.claude/*' ! -name '.DS_Store' ! -name 'MANIFEST.md' -print0 \
  | sort -z | xargs -0 shasum -a 256
```

ファイルを変更した場合は、必ず本ファイルを再生成する。差分が出たまま配布・引き渡しをしない。

## 集計

| 項目 | 値 |
|---|---:|
| 対象ファイル | 372 |
| Markdown | 362 |
| 画像・SVG | 8 |
| HTML | 2 |
| 合計サイズ | 8,639,008 bytes |

## ファイル一覧

| Path | Size | SHA-256 |
|---|---:|---|
| `00_Index/00.1_Start_Here.md` | 2135 | `3b6aa02f793dcb72923b8ebd74a4c9670c086c6da325743b22a989b676ed1d22` |
| `00_Index/00.2_Reading_Order.md` | 2205 | `693dbdf2d0625f968bbe8a2fb2931644ed8aa43cef67bce6f1b6b1726581972d` |
| `00_Index/00.3_Project_Map.md` | 11563 | `aa5c849786dd993ebfe4b2b17a8e1dbad924a85ff20697bcddbb76a67ef5d52a` |
| `00_Index/00.4_Document_Governance.md` | 1008 | `2fbfc21bb99babdde34ee026cd415d5ed7926ce26fed090ad9d99f410d24da6f` |
| `00_Index/00.5_Glossary.md` | 7544 | `119ef942acc5453c1961397877f89ab944e0fda2719143119052c195fd6b7e44` |
| `00_Index/00.6_Decision_Register.md` | 4395 | `30c0f2a05c64e3f56e727cec3a1715365b9a79fec72fc8e983e3a163697d7261` |
| `00_Index/00.7_Open_Questions.md` | 5857 | `c99927eb2455766e6623e9edde405e955dcd7f96ec3ae71e1c8e3861bf56818b` |
| `00_Index/00.8_Status_Dashboard.md` | 11623 | `83521c2275ac4675601df7816250891dcc98bdf488a616a092116c28c7bea832` |
| `01_Product/01.10_Naming_and_Brand.md` | 1742 | `37275c6a29c345ce554a6fa49711181a228a707234e66b932abaac4cc3c40cc7` |
| `01_Product/01.1_Product_Vision.md` | 1887 | `d4655af6eb4aa4b9526fe08fce5415cc23e145fa75799adced322fe6d5d9e2ce` |
| `01_Product/01.2_Problem_Statement.md` | 1835 | `03d33a4087989fe7decebd1dcdf2f94fb2c5b10f80b1d96ac02a320115d4d217` |
| `01_Product/01.3_Product_Principles.md` | 1739 | `9cc748d5f53cc98b0e07f5b90d6adc1c59be476eed5fa8376049c647c732c8c8` |
| `01_Product/01.4_Target_Users_and_Personas.md` | 1842 | `ecaefe7df451998a587c7cbb7e9589e2e274571af639c08607cc1638579df97d` |
| `01_Product/01.5_Scope_and_Non_Goals.md` | 4363 | `a75016e89f3b6fdbd5780050c0967e3a3410572af4bd018333b4cc5a985a6dc6` |
| `01_Product/01.6_Service_Model.md` | 1754 | `8f9953339a49717094ab3c04ee908acc604ff46ebbe5555cd08636c35e14329a` |
| `01_Product/01.7_Value_Proposition.md` | 1799 | `ffc789fcd6b4e41664ae1330293649ecb9ca9cbeb662888c2eece5419895f98e` |
| `01_Product/01.8_Success_Metrics.md` | 2493 | `16ce44d1b4eaa70113ba25211b96fdf6ffe4656a491e7add4daceee771a50bd1` |
| `01_Product/01.9_Adoption_and_Change.md` | 1731 | `8027f5cd1295cc1afc2141e548b212e6b52346f5c9eafe3ac701e76e832c0b57` |
| `02_Architecture/02.10_Workflow_and_Outbox.md` | 1647 | `4869098b94a38aaec298cb8eb304e155c4aa0042677d8f810745243818a43933` |
| `02_Architecture/02.11_Integration_Architecture.md` | 1642 | `37be2d10be55758e9836fcc89b55c19f9bef86acf67b864bd284869a04b4d5be` |
| `02_Architecture/02.12_Deployment_Architecture.md` | 1651 | `77f0812b315a9d436616f638577f346b720b9842b87abaf80823d77c62b1417d` |
| `02_Architecture/02.13_Observability.md` | 3865 | `42e3c9c0505ee6044be2f1d29e51b779d862b2c1c73a4b13a5363ad93b4cd237` |
| `02_Architecture/02.14_Threat_Model.md` | 11174 | `29077a0be71f9489324b3969666be0f135c274f85379fe56bb6fe84e65339c18` |
| `02_Architecture/02.15_Backup_DR_and_Continuity.md` | 1603 | `5565e28769667b59f66de344a0f6343d7ad7f84c0efd42a2a5a04fa8bf61a000` |
| `02_Architecture/02.16_Executor_Command_Contract.md` | 7323 | `01cdede8fe573c599ae9b3a521e1b02242a639d2ed7af2a697cc02232ea7255c` |
| `02_Architecture/02.17_Audit_Event_Catalog.md` | 15499 | `1bff4aecf0628f4eeffb9b9d11144845681a5312b385f34f0c1f51d6a2a45838` |
| `02_Architecture/02.18_Organization_Data_Model_and_RLS.md` | 21752 | `9695923769ff17ee0356f72a972935ef4e51310ddcbea28ec378fd901bbec29b` |
| `02_Architecture/02.1_Architecture_Overview.md` | 6936 | `014f1c60c33d6cfb36218115327de6c0068d4db956f8daa9bb0e9381cbb8b103` |
| `02_Architecture/02.2_System_Context.md` | 1618 | `dee50b22a0410b93302a4cd272bdb41c7961c9bb648c9929c957179ecce363de` |
| `02_Architecture/02.3_Container_Architecture.md` | 1652 | `c03baed27fa14a3e4c1ae86c046407d23a349501dab4a0d6efd7ccd809570fe5` |
| `02_Architecture/02.4_Domain_Architecture.md` | 1635 | `e8d5dee8fa819de259397e0d3a635c5dca9c6b9188d0fcba204d4281a68b21e7` |
| `02_Architecture/02.5_Data_Architecture.md` | 1627 | `38b73a3fc64b1fc3039f087759a8f770ce96ec6b3204f70df2a7074eb1501f9b` |
| `02_Architecture/02.6_Security_Architecture.md` | 1658 | `73ad04d20bcec6b8cac68100a843041a843152200333c399143b1ad6a9f783be` |
| `02_Architecture/02.7_Executor_Boundary.md` | 1630 | `d5f36e6349d95b27a3706c90189b731d42f82906e10dffaa36f0200d3e8bff3b` |
| `02_Architecture/02.8_AI_Architecture.md` | 1675 | `0e0a6d624fc5ed72a52773759a6cc6d8815eea030bf48e63d06d1e330fca8b7c` |
| `02_Architecture/02.9_Identity_and_Access.md` | 1633 | `ec02c30e563358484301bb45567cd7a5b0a5ed6475b23976e0e51735f68e238a` |
| `03_Requirements/03.10_AI_Requirements.md` | 1779 | `762002d89f9f4b18233d15eb7f26a317f647f34bcfc7f317c650c840b48bcb70` |
| `03_Requirements/03.11_Security_Requirements.md` | 3397 | `838f296bb44e40634cc265b2c55c05d691ed3a8c779f4bd5dfb8483c2dd9c5ba` |
| `03_Requirements/03.12_Operations_Performance_Requirements.md` | 4987 | `5d5fabc15a1779f3c08a08f3c1e4b3d071c4a8c5fbb381abddbaabcf9beac74a` |
| `03_Requirements/03.13_UX_Accessibility_Requirements.md` | 2584 | `8f08b26a9a1f480f806dbe276256cd1ba66bf8de0a1a2343d00baea6376c6213` |
| `03_Requirements/03.14_Maintainability_Requirements.md` | 1139 | `7dbd0248be421b2bf3acf1cf4eeb532e109be9b17d3bdd09554c2e6c70fe3e94` |
| `03_Requirements/03.15_Use_Case_Catalog.md` | 1827 | `f1f3713d6d7a5b70953c7f1a9ac690e525e6294842c452d9963b9891be26b201` |
| `03_Requirements/03.16_Data_Retention_and_Privacy.md` | 4409 | `608f066ed1ad4510ca7952c84e13f93378bf994382a3a137d6d27668e317e8b7` |
| `03_Requirements/03.17_Acceptance_Test_Strategy.md` | 1346 | `1c59e4736e0efe22888f0f530a0ec8fe08b319faba2a6a991dba92bc65f9247b` |
| `03_Requirements/03.18_Requirements_Traceability_Matrix.md` | 25260 | `083fb89d3ed18793d1c4f43cc53709266f622c2393024a368e7a48b71cc669d9` |
| `03_Requirements/03.19_Migration_and_Audit_Requirements.md` | 3255 | `9d2e51151c19cfd7ef13ce2bf241c53a36e8f2a5124bdbedd3a230b88c8c3606` |
| `03_Requirements/03.1_Requirements_Baseline.md` | 11757 | `54fc51a5b6aae1ec09672cbfbae5cc4eef13d0fd50d796930feab86ea9ca4c3d` |
| `03_Requirements/03.2_Business_and_Stakeholder_Requirements.md` | 1756 | `05b10fcccb01750d9ee3457a532acd74a1534cc7b763e7ea8f042683da4f532e` |
| `03_Requirements/03.3_Ticket_Requirements.md` | 4430 | `f4d995c9c2bbac6360527a6e24e505bc22b6005c6bbae66855c8c4e822f4d06c` |
| `03_Requirements/03.4_Knowledge_Requirements.md` | 1491 | `9f68149899ef431520a20b008cc8cd7f8290d3b1f1c01fbd23ce807dfbffd159` |
| `03_Requirements/03.5_Catalog_and_Approval_Requirements.md` | 15604 | `b927937bd3018b99ee8eccf43ea70750c06792914a6b4ad1be70a6a8f207028d` |
| `03_Requirements/03.6_Automation_Executor_Requirements.md` | 2255 | `c32de4903cc93841dc0c46111dbf9d3c00e668411a60176c1daa811ec2ecb1a2` |
| `03_Requirements/03.7_Identity_OIDC_SCIM_Requirements.md` | 7572 | `0a7a62ae582257c5211951a620b2ada7462013d343420143ecaa7aa424ae15b0` |
| `03_Requirements/03.8_Asset_CMDB_Requirements.md` | 1528 | `75d6ffc4f7325b36c333e730110fa600935839d7a889b03026b1e70e25aba791` |
| `03_Requirements/03.9_Change_Management_Requirements.md` | 1530 | `5edbd6ba0e3cec3ed29f9d8681216b0f6a7b8a0fca2c931f7128f7fc6bcb7ef4` |
| `04_Development/04.10_Phase_8_Plan.md` | 1932 | `075907524c388bf66ef1df78101936c3aa65fae37cc9090c28075bc444966669` |
| `04_Development/04.11_Phase_9_Plan.md` | 1959 | `6e2b2b06b4c5a3ca9280b9fae8206e95a755541194576d434a62b3b9a0132c0c` |
| `04_Development/04.12_Environment_Strategy.md` | 1549 | `3ac575252acf0ee22d08255ff19459cbc67783ab32a765ccb8b6cc3a2e1ddb6b` |
| `04_Development/04.13_Branch_PR_Strategy.md` | 1498 | `ab023a3c62366039f029dc29a79fb07d68a03d2a052915fe8d308738ded2c44b` |
| `04_Development/04.14_CI_CD_Quality_Gates.md` | 1551 | `8c73f42fcbd8544dc65691256315fcaacd8793c8f5d8c8b26542fb04a50b11b1` |
| `04_Development/04.15_Release_and_Operations_Strategy.md` | 1557 | `304a732892421abe94d100a53680a2c7659d3b320c26080b5d9c8acc4a98ed3e` |
| `04_Development/04.16_Test_Strategy.md` | 3575 | `fda4da02e3358d0c773871e324113748d3d20734fd94341b41dcea3491094806` |
| `04_Development/04.17_Secure_Development_Lifecycle.md` | 1580 | `1df4682b7d7c9dab9f48b6115aaf3945ea8347283e46dc4adc1fe9c7638a760e` |
| `04_Development/04.18_Codex_Operating_Model.md` | 1601 | `e219fb36a4ab0a5fce3bc1460e008c69adabefba432c120c77f4d7681368af69` |
| `04_Development/04.19_Definition_of_Ready_and_Done.md` | 4534 | `3e51b3f196b4f32718b9626b4aa35f6dc4ca5e9a0e54b17fcab9d0a360723536` |
| `04_Development/04.1_Master_Roadmap.md` | 4130 | `2ccc9e381f0659b75a6bf3d30348fcb70ea39701460539ab63cda0f1c70d906f` |
| `04_Development/04.20_Migration_and_Cutover_Strategy.md` | 1587 | `da894bc0cbeceb9c402d1c46b06b23b11bdb9118e3e7e446ef7ff97848c181d6` |
| `04_Development/04.21_Pilot_Strategy.md` | 1476 | `401de887efff0d14af0ca603f3a9a0c1ec104390a9f02118a247faac675718db` |
| `04_Development/04.22_Gate_Definitions.md` | 13372 | `c3bbc3684d41a4ee859bc51dc34dbe66eac01b1cc8b249d21f340a461af7dc92` |
| `04_Development/04.23_Wiring_Verification.md` | 57650 | `1cde1f1d07617f0eb4725babe70086bc8157598f28e79ff8d6aca46a637d0fc7` |
| `04_Development/04.2_Phase_0_Plan.md` | 2082 | `ebab14277498a5772b299b3e80ad7e74f4d7ce405bc88fa816603e46e9372ca3` |
| `04_Development/04.3_Phase_1_Plan.md` | 2074 | `c02bda42dbde824b9bb8a15cc1ef8da1367e6da11112512263965cde85f5bd9f` |
| `04_Development/04.4_Phase_2_Plan.md` | 2051 | `02ae7575f195c5eede36bbfd8483d364687d1245dac1fa67e2daa18a75f3ddd1` |
| `04_Development/04.5_Phase_3_Plan.md` | 1948 | `4796dd7f9111281757683d3a7bdcd5d5d7e0b4b21a9f00fd382cb5aced1d1172` |
| `04_Development/04.6_Phase_4_Plan.md` | 3172 | `f1251df8079cfc76705ce9760895f583f461dad394a621a5ba99fe3bf7f2b73d` |
| `04_Development/04.7_Phase_5_Plan.md` | 1894 | `1ecf1c9d4480e6cb8b41ba4fedc490ebcea36b4b56107bf6f42048454bbf7d45` |
| `04_Development/04.8_Phase_6_Plan.md` | 1900 | `520b69d8c2c2e1a91e9b6c59b4e0aa1abbaf3c391640c1c593fb7423624dfda4` |
| `04_Development/04.9_Phase_7_Plan.md` | 1834 | `7f64bda8551819d07aa58e5f705661b186ed43b45d37f4bc54b2f2bafd7898b2` |
| `05_Modules/05.10_Entra_Graph_Connector.md` | 1606 | `e0fc429170ee8c1003f83a290962e6f28b899bbd434bac5141a0f7f73251d674` |
| `05_Modules/05.11_SCIM_Service_Provider.md` | 1607 | `3cd27cb0aede2239f88ff0ebe10cfda4ef86df970f46a184ee69a0bcb2012fc8` |
| `05_Modules/05.12_Asset_CMDB_Lite.md` | 1628 | `ec0598fa42d5ffdcd8c6d1a83390b739a32ed84b9aeb9a4b0fd57d6ece51f691` |
| `05_Modules/05.13_Change_Management.md` | 1592 | `d7492f122b8fc319f51f4579c8a4f4bc29a7dd1da7a55eb35f77d4f5fb46e337` |
| `05_Modules/05.14_SOLVI_Assist.md` | 1601 | `b6b895fa5dfe282c4fd76eec6066a047c86b94dc5ee5c4b60d8dc167aa88ffd7` |
| `05_Modules/05.15_Notification.md` | 1584 | `3f4142f63b0a532598b37c07729dee5d11e56cf56fd8722f1d6c969db50ef435` |
| `05_Modules/05.16_Audit_and_Evidence.md` | 1631 | `0df63639d592455574964a870e9cfc5df6ef00008c42b3a4c22bd3f089e30f94` |
| `05_Modules/05.17_Search.md` | 1572 | `4426f11e3692a95f42aad5f9228cd572c896787657e6a1d74f3174532e935202` |
| `05_Modules/05.18_Admin_Settings.md` | 1608 | `ac842b4627d6f586d6c422379bd16fe77442c077ab3f44acaab11b5d16c85b9b` |
| `05_Modules/05.1_SOLVI_Portal.md` | 1629 | `9a7c435e099bf3473f55167d113ccec96709bda826c8518aad23f2c266690104` |
| `05_Modules/05.2_SOLVI_Ops.md` | 1598 | `8c9121079c17101e581b50ff232487ba671c5e264c164ad737bbf2e1a049ac72` |
| `05_Modules/05.3_Ticket_Core.md` | 1587 | `fcda21c75472c04e364ae8ca4a7dc1e612536ef3dfe70843d71da7229e196b3c` |
| `05_Modules/05.4_Knowledge_Management.md` | 1607 | `23a227ebcdf38acf30e8157ab77ab88bcc36b76e3f060aaa7ded2151dbfbdab4` |
| `05_Modules/05.5_Service_Catalog.md` | 1599 | `6af7dba2812d252243b3d02d36d6608b02648c39c69d94752f5e26f1f80deb3c` |
| `05_Modules/05.6_Approval.md` | 1536 | `c28f18102afb1a3d89d365b5ba679c645f3b054325f871845400a97b13d7ac71` |
| `05_Modules/05.7_Workflow_Orchestration.md` | 1630 | `dda2b5c4c78f8ab737dfb97dcfa58962e3f20a15a86450a188586e275a431404` |
| `05_Modules/05.8_SOLVI_Run_Executor.md` | 1588 | `c9579abc2e14d7b44f5ac662b23daf7bff65f72d39c6011225c1db36cbd88875` |
| `05_Modules/05.9_Okta_Connector.md` | 1560 | `d679519010367687d12c7b0c74b77c938c0e717799c7202ff0e15e18ab3ad703` |
| `06_WorkPackages/06.0_WorkPackage_Register.md` | 29612 | `e2c11c62a221acac0136bf8cbecd0868d5e85c6298fad252086e765bb15c8dc0` |
| `06_WorkPackages/06.1_Dependency_Map.md` | 9498 | `95a8c043406d52fb53b92087680b3cac73cf331e8888083a7f7ff1afb072980d` |
| `06_WorkPackages/06.2_Evidence_Index.md` | 951 | `920e59849445ba345355353d487e7cd1d9a2a64aa6b7cd5d65ca709fa9c55d48` |
| `06_WorkPackages/06.3_GitHub_Issue_Conversion_Guide.md` | 3349 | `6e0beb26b78a2bdce269f8b57aa37afe4384e9ee56517ea6b991b3c25e3f0201` |
| `06_WorkPackages/06.4_Backlog.md` | 6997 | `6f83536bd37767b749cd27fb306fcd24da61ff7d4166209a5621eb88615ebe25` |
| `06_WorkPackages/P0_Planning/WP-P0-ARCH-002.md` | 5051 | `840ab1e14b0b23d071dcf5730bfd75c004d5ea127d6bb4139c71c46a243b20f7` |
| `06_WorkPackages/P0_Planning/WP-P0-DEV-005.md` | 5763 | `a0b87b6eb98378a63cd7b240691a0cd7c5cbc14a4f7e713120ed421f39e3b760` |
| `06_WorkPackages/P0_Planning/WP-P0-GOV-001.md` | 5415 | `1f158f95c1cb399edbaf738ccee2cac4d5a48ed898e80571e91317dd55aa5baf` |
| `06_WorkPackages/P0_Planning/WP-P0-REQ-004.md` | 5025 | `b3b2c1f7566fc305f28235e877bb37af87c7efc700079633663192f84b63edbf` |
| `06_WorkPackages/P0_Planning/WP-P0-SEC-003.md` | 5124 | `a37db72cd77fcb45dfb014a4a480d1f3f381140cb0362da690348156a3008b42` |
| `06_WorkPackages/P0_Planning/WP-P0-UX-006.md` | 5360 | `36c2af90c0e2c0f09f222a0f61737cb4af0866db6e30d8034fde17c3ce347911` |
| `06_WorkPackages/P1_Foundation/WP-P1-AUD-004.md` | 9732 | `3b08d0e796ef622a1f6b3b6fa0cbc9f6b9fe83d1d5ae719d801e5b7c0d8c2503` |
| `06_WorkPackages/P1_Foundation/WP-P1-AUD-018.md` | 4738 | `ccbe72af328e3d25aa8909b338cc1490f2bf568e2c018836235cc385df35deb0` |
| `06_WorkPackages/P1_Foundation/WP-P1-AUD-019.md` | 4639 | `ef96218472c161ef5a871c91b25015c94f69709bead41e6bc063ee69b8284b18` |
| `06_WorkPackages/P1_Foundation/WP-P1-AUD-030.md` | 9541 | `fb06bf7a58b6356e17c81b49a84d70accbaabe93935a71d9775a52a3a24d1229` |
| `06_WorkPackages/P1_Foundation/WP-P1-BCK-007.md` | 5578 | `1e191b7b466b790bf0d530a608cd76f36e784daf2c646cf388c22ca131200a70` |
| `06_WorkPackages/P1_Foundation/WP-P1-CI-006.md` | 6661 | `b2df1703976abd4e3f71800f3095f9350ac0f345ecf465fea95d700d38c7c6a3` |
| `06_WorkPackages/P1_Foundation/WP-P1-CI-027.md` | 14578 | `18a2afb5773c4225b5705b79c1ca8c53302f81d4d24dab9cc45a2eba22830aaa` |
| `06_WorkPackages/P1_Foundation/WP-P1-CI-032.md` | 8475 | `d7ec0802de2a5519fe1a904148976632df0259ed20e86680449f32c7eb261d56` |
| `06_WorkPackages/P1_Foundation/WP-P1-CI-061.md` | 10853 | `06d42b3623cb4d5e90eb4413ffb0b77fa0dc463ddad090000705e947755e2192` |
| `06_WorkPackages/P1_Foundation/WP-P1-CI-062.md` | 5604 | `505e218fbdf03e54897b22ead85ff63b7f097723c0ae53a8315179b2317b3b70` |
| `06_WorkPackages/P1_Foundation/WP-P1-CI-063.md` | 7396 | `f99b39d41d719906156b7752f0377aa7a8d4647fecb44c7e75e70e0b3e625c78` |
| `06_WorkPackages/P1_Foundation/WP-P1-CI-064.md` | 5553 | `335cd7a083ca0a28ec9162d1c55abc67945257e55fe88267cb26439cabe5be05` |
| `06_WorkPackages/P1_Foundation/WP-P1-CI-065.md` | 7424 | `c8806ab5787791ae56d83ad943b715032233564ffe439c2f7e5d295ed064c7b9` |
| `06_WorkPackages/P1_Foundation/WP-P1-CI-067.md` | 8496 | `59a1c80eec2db4db4a67c19d703f2c9d7444a8d8e0e1b2170f68820f2d7d7780` |
| `06_WorkPackages/P1_Foundation/WP-P1-DATA-002.md` | 6910 | `7844008954ea126c43c206e4100aed405390c16d1a96d23f5e983f503fe77b3a` |
| `06_WorkPackages/P1_Foundation/WP-P1-DEV-026.md` | 7649 | `4cbdad1fc92c93f5db1a33f035a6091f174fb5a587e668345f4bca0a1ebb08e1` |
| `06_WorkPackages/P1_Foundation/WP-P1-DEV-029.md` | 6295 | `119cba3e8afd773c289537a321347d966718db0cb5fb268c7af0a19c5edc0b7e` |
| `06_WorkPackages/P1_Foundation/WP-P1-DEV-031.md` | 5796 | `fafb814b8a7d1f67949ebb228e7a74a8ccbf8b414462c0a29dc7235c1286f443` |
| `06_WorkPackages/P1_Foundation/WP-P1-DEV-033.md` | 7070 | `2d324b8b9d7ae5af06411a0eaa58387eebbc073b20c07a52e58268347d1c8ec5` |
| `06_WorkPackages/P1_Foundation/WP-P1-DEV-034.md` | 5959 | `fe2218b878f2fdc71e2eab7287c8c6b81ef5df1362765842b0ad8f2da96ff5fd` |
| `06_WorkPackages/P1_Foundation/WP-P1-DEV-061.md` | 5524 | `96d372d6e90667343d339eef7cfff990bb3c9e5ff6aaebaff10821353c23d9c0` |
| `06_WorkPackages/P1_Foundation/WP-P1-IDM-003.md` | 7433 | `ff34752fd20d984a151d09127706c80ab3eac35f1b329608e0fe402c29e835d4` |
| `06_WorkPackages/P1_Foundation/WP-P1-IDM-009.md` | 9801 | `5f299631b2b213a10cada05323d6622b14f987ce7945f279de36b9a22242e089` |
| `06_WorkPackages/P1_Foundation/WP-P1-IDM-010.md` | 9595 | `1377a376a181907a560f197e22d3dff91c450380850e670f5cc14c6d7826f765` |
| `06_WorkPackages/P1_Foundation/WP-P1-IDM-011.md` | 6733 | `9c4cdc63a79e74c7efbb1ad545e2085ebfb7d47a5a1a391b3cd6e55d10f181b3` |
| `06_WorkPackages/P1_Foundation/WP-P1-IDM-012.md` | 5570 | `dfda603eed192f4a371ff2e4c97f4159e7170c91f51eab6ef919640032a3b7f9` |
| `06_WorkPackages/P1_Foundation/WP-P1-IDM-013.md` | 5242 | `ef6606cbd1439045556c4ef31505ea518e795118adb3ac69eddc994316a64a4e` |
| `06_WorkPackages/P1_Foundation/WP-P1-IDM-014.md` | 5485 | `638d29ec547e7108b1afd724851f4dabb06707537119ba5dd2a83da66edcc3f0` |
| `06_WorkPackages/P1_Foundation/WP-P1-IDM-015.md` | 5014 | `3d6e46eafde8d52a89e94943f267d1e4edfc1ab5cdbf656d972e777fe0a66c30` |
| `06_WorkPackages/P1_Foundation/WP-P1-IDM-016.md` | 5702 | `d153cbd1501d65661ff0aff5aa07f57344c0ce06cd913b8e048d0060aa4b76a8` |
| `06_WorkPackages/P1_Foundation/WP-P1-IDM-017.md` | 4947 | `66de1c01b95b4f10d66581d3527b7e35f3fde8f5085a46bea4ec4faca8f87f27` |
| `06_WorkPackages/P1_Foundation/WP-P1-OBS-005.md` | 6702 | `a4882984473e21abaf32ada3a2659c793e4f1a7c1639c22395a2b017bb97b6d3` |
| `06_WorkPackages/P1_Foundation/WP-P1-PLAT-001.md` | 6018 | `e94af8001f3671cf859a7a1fa75154bba95558f2e1d857304a1402339a88c108` |
| `06_WorkPackages/P1_Foundation/WP-P1-PLAT-025.md` | 14157 | `92ef3de88ff70af03657a6f992ac1f96b171cebd75c14914b4fa6203572ad902` |
| `06_WorkPackages/P1_Foundation/WP-P1-SEC-024.md` | 17390 | `65164fab288a8989c2aed6077e0761da54637ac20fb4866bace654ae9d219bfa` |
| `06_WorkPackages/P1_Foundation/WP-P1-SEC-028.md` | 17802 | `759a61e9c66443b83ea99087356107ff71a5e7186b3867a106c7de3410f7f20c` |
| `06_WorkPackages/P1_Foundation/WP-P1-SEC-035.md` | 10792 | `bbc3072e77228572e3a5618f0e70a8191672deb73aa4cc6e527d6df8a5278374` |
| `06_WorkPackages/P1_Foundation/WP-P1-SEC-036.md` | 11270 | `bc25b480d0d497afc8b78e47b0546f27055a4d195b5a16f2321dd1138ab81f56` |
| `06_WorkPackages/P1_Foundation/WP-P1-SEC-037.md` | 11922 | `13f8d78515f33778251d353550a94ad9f5924b5128e88dbf66407fb311b85da4` |
| `06_WorkPackages/P1_Foundation/WP-P1-SEC-066.md` | 5774 | `5ab57f80e4836bd76407467d86bb9490ed04b38fb1ceffe23310f64b552b01be` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-ADMUI-050.md` | 9612 | `13cb3f2a7b4ddb22d2d94456d9022b5ef1c1df5473a8b9f325452f68e48e9943` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-CLOSE-014.md` | 7874 | `88a9060d7883047a73e846e34baef79ea290df6673c963b91b3645e3a6e8970b` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-COLLAB-004.md` | 8546 | `58758a953a8623c7d423f265472e0eb22f3c44de072189fb638fcb935e672b20` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-GATE-007.md` | 6043 | `e7fb73a5b1c72e3b3f6d19ac23d0173a2021b19e6c65b7cda9cb4147e002d570` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-GRP-015.md` | 8246 | `a0c7208c32c4d5ac12ff2d8240a4524015bd1cbd85eb9837165b901088445d38` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-NTF-005.md` | 13893 | `bacbdaebc2faef43815d8012eaec628c2830393dc6bb42f0b61e8a8b4e27814b` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-OPS-003.md` | 7779 | `8be31195ca616b9470285a081c194d545371196fab3e3243a8decf5110276bb5` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-OPSUI-010.md` | 9283 | `9f3f15ec522600ef01db8c5d56f4c3e3850fa563cf13ed0fae6fdd7c4389c8e6` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-PERF-020.md` | 3941 | `37e94d16d277faae0b84db8dbb47eebd70574bb6bddc79241a1090212a2f369c` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-PERF-060.md` | 12271 | `84d71ad615fbd7145e48427777c7f2e5b3b8637af599c9887f6b10b7f1796afe` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-PORTAL-002.md` | 8407 | `380d7fee1b27ac1c3e75ceea376f86252132b19192df8935cd4ec4ca9a51601e` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-PRIO-013.md` | 7396 | `a2f4832c3bc67d9f25390f53d9c050ff875c367fba86d3b6bd4661513bb1dc77` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-REG-023.md` | 12450 | `4a860e835789cb26c976455823cb5bc166ddcdc2b04be137b547800068fa66dd` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-REL-009.md` | 10756 | `b222ff1b72a59affd29e15b69e37b706268c2195de3194583e2d5b1d84d78aee` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-RELUI-012.md` | 9572 | `e88ead4cc06ac8f481983e10bf11443480a9a4ac15a8538c0d3a2743e7a4aff4` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-RPT-051.md` | 8942 | `d6ec1dff9fec5e9a01217e1ac637bf3ca40648a555966e9e4c1e0f2fb12fa4e7` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-RTM-019.md` | 5590 | `4a37340465e14160e49b4ba8973966513d4f3ecfbc677de342a74be809d30430` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-RTM-022.md` | 14242 | `f88910c9e88ada0cc34762a7a4898bb6f8acff9eae4025f8f163db31a053caca` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-SCAN-011.md` | 13071 | `7de75d9ba7a27fe2e490f4986f09112635c614c19401291ba2a82d78421fa616` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-SCAN-012.md` | 4939 | `e0f52acf2d7f09bccd2ae6e2c3ac8b9b52e9ffbe73f22cb81ec7e9361fc10d81` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-SEARCH-006.md` | 8645 | `a6be34960e6e4232bbceb7a2b980374b0964e59fce15b662541c945ddba8bc3b` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-SEARCH-017.md` | 7743 | `57764ef8d40f769456bccd90803d0bc98dcc4c081a1fc1efc65868cd9cd3ab76` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-SEC-025.md` | 16142 | `d1a7eba1cd143b8011a61ed9f8afc4fa0c96c122b462a27c8c8797ea00aac3f1` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-SLAUI-016.md` | 8579 | `f832fa1e7ec0a21da05bcee2f528e06f07bc43c75ebb397ee457c5d5b98cf878` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-SLO-008.md` | 9301 | `8d03026cf02beb9ba25e96a413c39ebb91841a12936dbeb6feb45cbbd30d2f84` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-TKT-001.md` | 8504 | `90f2ffc0abf4856e99ecf6746b54a2b8fb483f933df4de80fc1a5c29dd774f33` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UISTATE-018.md` | 6599 | `08a90dc264ef0670fa89256b8eb1f12c60b47912952d9ce7874c20e317e0eb00` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UISTATE-020.md` | 5453 | `8bf7e4b5f3dcf949ccbd84dae1e63007e26472193d48be57b1606859da3af5ba` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-025.md` | 10537 | `7a739486901d21d2fa5eb89fa477398c67b5c826779a35f3a04023bf919cc828` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-026.md` | 6437 | `30bb6640af888c8661a8cd54591ddb9faebece0a231b655289cd884ade786f6f` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-027.md` | 5696 | `0cfb10c8a56996444ff80c491b5570b1847c2106f24a6adf510ae9f2725f8a4a` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-028.md` | 6453 | `2b3b9cc6afcd17312d85e8e45978e1c7dce699f7b9886491c455c427ea0a4c5d` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-029.md` | 5518 | `03325c17be3fb2fe46547e2284a96fc9baaadb7a938f6964a1adf537b09faf42` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-030.md` | 5341 | `082078af2b474a15513a48e924621394d75d0ef2189efe3700d749ff9816171b` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-031.md` | 4522 | `6c4d6adc4cd333db948ba465f57969829b12720979384e4f0e9e77655b96d2a8` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-032.md` | 6733 | `478be079cd3d9959493efd38d4eb070ee9e6fbad77772f05fcb39fc4f67a4026` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-033.md` | 6285 | `fb3727e90792441998d582fe207587813f34578794d7b3a7114ffe693cdf76e3` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-034.md` | 5770 | `515fae20dead8c7738fef89bf5612275d6038010248d9204a86487c69fc46283` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-035.md` | 5359 | `975d150d9ea0f411b01ad93c7aa5b4b8b2bfd6aece4e3a1d4eb6430604107e2d` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-036.md` | 6442 | `f63ac6285b244c2bf28bafe313357eece791bf28f071f5c96472b3a70498960e` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-037.md` | 5220 | `03542bc53825ffbdb6a04aafe123533312d8c81bf1062b9ee5e8df06fbd05fc6` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-038.md` | 7811 | `08c72c57eac275dac55052695bc8e991903bf5af8293f33448d8f5890872ea1b` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-039.md` | 8344 | `68b155b15104ae77d70c6a3f8bb980f0c41e1361a97f7bdd4742b244117b704e` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-040.md` | 9627 | `f8f1b8190665a0915760f7dc8b9b492335b19bf0dafef13a2909e644f35e7fda` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-041.md` | 11742 | `a91de5971f4bad892ceeb699cc6d3a7813192e7a7a529816fc435df65a42a9ca` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-042.md` | 9876 | `6fc60cfe3fa90292b46cb05c3ba9d3fd7fc624fe9cf17a6e4d58c513ca4f1781` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-043.md` | 11439 | `6a9fb166ca021d8c8354b80d9e649ff95c416bbc557a834b0009dd2f9243caa6` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-044.md` | 25587 | `ad361dac3c559c4b03a59d46b8d39e1f2e20eda30dabaa9685cd4eaab28a5559` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-045.md` | 14574 | `9018504dcfc176f1a911079945767b87839dff395ae4bc6a5420c6a1a1aee7ce` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-046.md` | 12575 | `e953c9e8a239919a01d1ebb9bdf288f2905f3ec1df6f8fcbb11110e851b1562e` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-047.md` | 6613 | `3e7f0f04b5dfb8d4c2584467794f9414285a49998b5e539d2bcc21ea68b37c48` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-048.md` | 7460 | `d0540b142109ad65b10137cb98b99f9b270cde9d44841125c72b508ade488279` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-049.md` | 8870 | `d641385fe6ca13b9503f58e4ae3be2afd445b0fd7335fe5bd5ffb3bdd69e4b17` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-052.md` | 8107 | `8fa102ea49a142662c2c554e3e0d1a9bb6b955a3ba8d55328088df371124496b` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-053.md` | 7968 | `9ec2a4b275ed0a24fc10b20c13c23301af9a54857c2ebb187fe28d4429f5978d` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-054.md` | 6495 | `1848a0f4230ce05cb0f3dfac04ff62ffd14847976169310b3aa51398e222e019` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-055.md` | 6749 | `566dcec67bb50683c242badbc82c0cd3433a665dd910fc491df0326c8c130454` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-056.md` | 7576 | `27e0d7518ff037671eb94cdc17d4d3e8da0bfe59d12cb4c34622fbdaf0f3757b` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-057.md` | 7042 | `0273d60f58fd4814da37878fe1588506046ebf34a09b74dee663526b671b09ae` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-058.md` | 6444 | `ee2b972e75f6ad757923a59643b57beef621cb574f2392345711c230b4d1a9e9` |
| `06_WorkPackages/P2_Ticket_MVP/WP-P2-UIX-059.md` | 7027 | `37393cb053aa30e554ff2ba54e7a0fedcb3e0e6aca5b1f3baff899b0eb4bdfa9` |
| `06_WorkPackages/P3_Knowledge/WP-P3-AI-004.md` | 2815 | `119612c14ce1623fedf5c3f1ceccf17c0e9c2ca2f233216458011a0f5a3659d0` |
| `06_WorkPackages/P3_Knowledge/WP-P3-KNW-001.md` | 2741 | `f001d2c24099e5178b4220ccc516568ca35531cff896bf6094dbda64c2881942` |
| `06_WorkPackages/P3_Knowledge/WP-P3-KNWUI-059.md` | 9688 | `125c2f1c7d1b18f318ed6bbe2159807b08382ceaee5f75c52a967e133d57e238` |
| `06_WorkPackages/P3_Knowledge/WP-P3-KNWUI-060.md` | 8377 | `68bb6fcc1a02503d5bf5257c313058cf798c0b2adf8dcac4b6b79eb585cee477` |
| `06_WorkPackages/P3_Knowledge/WP-P3-KNWUI-062.md` | 8279 | `6492a83e2976e8c512a348e020963277e1d75820fbce9259a163a59b18acb723` |
| `06_WorkPackages/P3_Knowledge/WP-P3-LINK-003.md` | 2680 | `698b45699928c6ecd0bbc51cc653d82aa09564026cad7c70afd05e2035ed9557` |
| `06_WorkPackages/P3_Knowledge/WP-P3-MIG-005.md` | 2735 | `82bac58cf9fec6cff161fddb40115ff3b48970598ba1880b3549742dd87af921` |
| `06_WorkPackages/P3_Knowledge/WP-P3-SRCH-002.md` | 2711 | `a41a8720219a21b2c186a909828ced566eeff724216f32697d2c4009709b15ef` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-APR-002.md` | 9060 | `7610ad65d6487a0162bb8888c1ffe6ac810ad70c34b6519fa921c2131838580d` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-APR-010.md` | 16747 | `4e4f211b9e1e21ace108fed8c5801295415d5c071133e96a2603c7cfab3edfaa` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-APR-011.md` | 20626 | `cc6e8e20942e32da44d8d8e72eb4a0cc99524bd2077591e66aeedbfea5427243` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-APR-014.md` | 22490 | `2c3460f1e14b3eec36469b522c8fb9610afa290bd004e13189f8c88f288e8829` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-APR-015.md` | 40390 | `c7c822454d0dc8ad5e27fb198b5d6a381e38c49b343d43f4fa625109a89b070e` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-APR-016.md` | 49545 | `30479f88df310ea42fb8b2c9756d3a521175ae3f44aa837c194eb3b243f113cd` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-APR-017.md` | 11123 | `837dcd26bf99a2105e687db03dd40f26f764383e6c50f5d5c6a82e9293822fda` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-APR-018.md` | 56832 | `406261e2261ad02252699ad7fcaaad0b225878c120eff83483d887c4ee8cc9f3` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-APR-019.md` | 47654 | `9d8a17c2df5be82e424d8ef22664d08417cfda751eba77a3f3d353a473fc42c5` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-APR-020.md` | 57456 | `8946ddc0944b5b7b2c314c6d47f5268053ebff1f4c61497a7d07dc21a9f90213` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-APR-021.md` | 52547 | `83ad1de59c093037b3bf0481a04a9524169662fcb4e9ae84709927e429be00e4` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-APR-022.md` | 8595 | `94a1a9c3b915eec9e8a42de903f4210d15861b6bff389ab3e5166122527b9b20` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-CAT-001.md` | 2747 | `0d2d0e25bc421e3f9d1e3edfa4100ef84ee430a3ccab84a37b6a2c92653775f1` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-ENTRA-006.md` | 2752 | `fb847d4895c7df5378a298d34548dc6b3701cee7ff24f09b7cf881e2b2b0d8d1` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-EXEC-004.md` | 7187 | `22315c333f830b4dad710a897e95e871abe0a88fd6b9de2eca533504295b8062` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-EXEC-008.md` | 6383 | `6c4e2e6501c3482f42511725b0965234fd726005766533e9da0010ef2602d3b4` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-EXEC-009.md` | 6477 | `5cf0624def563573c18fa4f25a9e1066027e74fefec704fa6371fd46a4357661` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-GATE-007.md` | 3153 | `c01af4c51da3d1a6813d44df1d682e94aec731f3a2458b3f315904aa7fedf204` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-IDM-012.md` | 24611 | `f67c4fc29653d6dcd17a77c4cce63ee5299df4deab35644e76072403583f5448` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-IDM-013.md` | 36904 | `d7feceda3a4922438c2f40344653eee060e69cd5a65752cadf6d5eb739dc9d53` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-OKTA-005.md` | 2742 | `5ce3b926fbf3ef0ef906dfe6df1697ea6185f3e09b705b8894035935d2695a78` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-SIMUI-023.md` | 9241 | `5c2c02d2adf30d9d6c69af29433733f1facf17eb969fc40740f9bda6faa5f52b` |
| `06_WorkPackages/P4_Approval_Automation/WP-P4-WF-003.md` | 3356 | `235e198cd5e0589795aaccc72bb6c6cdce50dc75a1970c4e8532faabebdd7e63` |
| `06_WorkPackages/P5_SCIM/WP-P5-GROUP-003.md` | 2727 | `855756aa2aa8a1f4d41fcc0c38a9d2328f85ddbf090e804d741bbc77c3862fee` |
| `06_WorkPackages/P5_SCIM/WP-P5-IDP-004.md` | 2821 | `b83d9ea551973af8ab5873771711e95f99af3b01ae1503ab428c6d4608b73c0e` |
| `06_WorkPackages/P5_SCIM/WP-P5-JML-005.md` | 2737 | `57515dbae0919cbb8001560b310ae877ce99982f455c8856ace657d5662dbd9a` |
| `06_WorkPackages/P5_SCIM/WP-P5-SCIM-001.md` | 2710 | `6c9434140d6a9524ff85246a0342a1faf8663bd5b575d1c323cb4816566f774f` |
| `06_WorkPackages/P5_SCIM/WP-P5-USER-002.md` | 2737 | `42f69c6e5cbabe9075632e5f569a7644b36ef59dc340be49ae1d473e8fb1710b` |
| `06_WorkPackages/P6_Asset_CMDB/WP-P6-AST-001.md` | 2678 | `c5f80b0d609b96084e792a7ba124236060c5019c05069ad14a73a87f0bc6e66f` |
| `06_WorkPackages/P6_Asset_CMDB/WP-P6-CSV-002.md` | 2662 | `6515266187ee95cf917a74a35acc4b8054ea0a65125de3e85bd0c0caf0ab7c7c` |
| `06_WorkPackages/P6_Asset_CMDB/WP-P6-REC-003.md` | 2687 | `c216ab4f2273ed170d075c0098310b6b027699f1a25b619698405275f7f021eb` |
| `06_WorkPackages/P6_Asset_CMDB/WP-P6-REL-005.md` | 2742 | `6859ae2d1755fa1afe544ea1ee296b6bd6d5cda40808dec5dfc199961fef77e7` |
| `06_WorkPackages/P6_Asset_CMDB/WP-P6-SYNC-004.md` | 2744 | `fe26b9f5b49bda3e43429af8fcef7a9e2d648972bce0ff88999da168b5daec1f` |
| `06_WorkPackages/P7_Change/WP-P7-APR-002.md` | 2938 | `2c1e7c0ef79d73fe2426400b5437ac8cd2c51aa115b4efe7506aab7399c1806b` |
| `06_WorkPackages/P7_Change/WP-P7-CAL-003.md` | 2633 | `a162a220df744e4d1a78490bb119ca519d9438e932d6de907d0eb7c4db09fe23` |
| `06_WorkPackages/P7_Change/WP-P7-CHG-001.md` | 2699 | `21256196ec507b398f3b09f054b94964dcddc71ef28ede3747f7754c7d2a63f2` |
| `06_WorkPackages/P7_Change/WP-P7-CHGUI-005.md` | 8832 | `14963434f267c905ed7a1d01dbbb7fd5060f99060aea3c054f76db465c1f7f0a` |
| `06_WorkPackages/P7_Change/WP-P7-PIR-004.md` | 2760 | `3861e1ef3a66add71aa44d1f0fd15b85b4ba1afcb15a6e9bec70376a6efdf9d4` |
| `06_WorkPackages/P8_AI/WP-P8-CLS-001.md` | 2746 | `65dc3190f830d6cb3cd8370fbfb56b6ce1575bd4971010099cbf3c7992ce3eb5` |
| `06_WorkPackages/P8_AI/WP-P8-EVAL-004.md` | 2791 | `1d604124859ae2c3495db18593fe83d573e0c214801cefb3ab4f2edfe354c45f` |
| `06_WorkPackages/P8_AI/WP-P8-OPS-005.md` | 2776 | `c9633905ff489f2249a1d3c4df38f3d461e2b8e67826ad1f99415fcfe8669bca` |
| `06_WorkPackages/P8_AI/WP-P8-RAG-002.md` | 2862 | `e00bc1163174049a2907a3b1e4b3d9e2c47a9bf61c41bb8f3d95d33a8092fde2` |
| `06_WorkPackages/P8_AI/WP-P8-SEC-003.md` | 2854 | `0136325c12fca0192e36a3cd2a38fd49753f9ee7f3659ccf8eefbf8ff4cd032a` |
| `06_WorkPackages/P9_Migration/WP-P9-ADP-004.md` | 2765 | `b23886d874315ec181de20b0acecad89146158adaf0c9248ad346bdbdf1f69f4` |
| `06_WorkPackages/P9_Migration/WP-P9-GATE-005.md` | 2870 | `592b505601b44fdb467aab7a1558e7b47df8cb14b864da26a095853fb02683cf` |
| `06_WorkPackages/P9_Migration/WP-P9-MIG-001.md` | 2851 | `31269f5e476a248f577fee1dbf76cce7fc248965bfe102e1c4f2b61b18174584` |
| `06_WorkPackages/P9_Migration/WP-P9-OPS-003.md` | 2795 | `ba0d5f4cee187b712a86b1600101da9bd2ffc34856337658d1461501f6572d46` |
| `06_WorkPackages/P9_Migration/WP-P9-PAR-002.md` | 2746 | `e770e305931119ce830c5f10f279122f0751b5102ddecf15217e0ba3ea0d89db` |
| `07_ADR/07.0_ADR_Index.md` | 8042 | `aa8c172709fd67e133a9ee08b707f19f935ea3b58c0444624f222119356ea474` |
| `07_ADR/ADR-0001_Modular_Monolith_First.md` | 3381 | `fa08e6ec693de5fe82995b0e944504de53dfd88f380cb8c9d45c40ea88229259` |
| `07_ADR/ADR-0002_TypeScript_Core_and_Python_AI.md` | 2443 | `e5cc4bbfd293d3b30cd0f87aba7607a7b07181f7db3df5f771f31ece70559f66` |
| `07_ADR/ADR-0003_PostgreSQL_System_of_Record.md` | 3047 | `d9450004d8efc3cf8f341e12db3677e9f36043cb7b88a5c8ec41a5e6a84468cd` |
| `07_ADR/ADR-0004_External_Identity_OIDC.md` | 3283 | `14fd211469ab652089c21969cf57de044e332a981a7b44ae1aabdfb00a9a1251` |
| `07_ADR/ADR-0005_SCIM_Service_Provider.md` | 3282 | `3a9e3df863f12d09293bdf55abd462999269ea1c58e1451024a4f3be925b464a` |
| `07_ADR/ADR-0006_Privileged_Executor_Separation.md` | 3571 | `cbcbabac7e8fd58ebba7546a04aa1c9357e38435365e83587531dd108d88ea76` |
| `07_ADR/ADR-0007_AI_Advisory_Only.md` | 3134 | `da8219ca23dfad49739a7b4acd04a2dbcf7daf18e7f4dc3b957007ef5d81a6e4` |
| `07_ADR/ADR-0008_Transactional_Outbox.md` | 2777 | `14871747daec0a16585978c4a44fcc9772f1acfc77ec64051afe50501613a73f` |
| `07_ADR/ADR-0009_Append_Only_Audit.md` | 3247 | `1f78363c6dd56216e853e37dfae493497a8f959b2beb3efb58f7ab8c87e6fc9d` |
| `07_ADR/ADR-0010_S3_Compatible_Attachments.md` | 3120 | `e979e8805c77277d8fb612bcda0da8bc2f901fcdb1d6645ba01793adaccbfe80` |
| `07_ADR/ADR-0011_Postgres_FTS_then_pgvector.md` | 3537 | `6629a02856e093ddf3b5878a567bf6c77b1ab429652f24f5a0caf70bc9bf5cb3` |
| `07_ADR/ADR-0012_Defer_Temporal.md` | 3131 | `2102c721d02dac54bd371fd25332f57dbcaa9311138b71ab19c640e513a61883` |
| `07_ADR/ADR-0013_Current_State_Plus_Append_Only_Events.md` | 2750 | `0f647176553e5ad3923dccd8c51ce3c49fde64f6e6fe98e303706fb95a3a6e53` |
| `07_ADR/ADR-0014_No_Custom_Inventory_Agent.md` | 2756 | `867e543646d11746c102e08a80d5a545b98c3c0e5bc0bda77c8fafa33531ae58` |
| `07_ADR/ADR-0015_Organization_Isolation_and_RLS.md` | 3742 | `6a14af3250b9a05d6fb9b6a816a6d7a456a5474d802809356ee58e8ca9e5b228` |
| `07_ADR/ADR-0016_Secret_Management.md` | 3420 | `8c4252c85b14c42b8704463f766fac0025c90cefad83924789707b253b0a8232` |
| `07_ADR/ADR-0017_API_and_Webhook_Contract.md` | 3218 | `80f92a3989d0bdc27ae180fe7dcc8b4fe011230a6e5d84348ee443815efb243d` |
| `07_ADR/ADR-0018_Deployment_Baseline.md` | 3930 | `314b0a1afae5441ba0b6228c7eaa5564270827584de684d6d271e3a639fe941c` |
| `07_ADR/ADR-0019_Local_Authentication_For_Development.md` | 8086 | `3f6f583a336031f04ab47ea178658cc377da436cf25b6b2fd80c01cf03d9016b` |
| `07_ADR/ADR-0020_Catalog_Form_Definition_Extensions.md` | 3185 | `beef8e6b59d02328492409060d2c58de1d8c068db78a5cb82ca555301250f817` |
| `07_ADR/ADR-0021_Catalog_Delegation_And_Fulfillment.md` | 3699 | `978934f8f7b0ffa5ff1e28c0480b7132a8683e24c5fd95e3e711b44f5240b0eb` |
| `07_ADR/ADR-0022_Catalog_Optional_Request_Fields.md` | 2705 | `7279011634ed299ccdea3d77298d0272f96dbadfbcbe7322836e5d75269bb4b8` |
| `07_ADR/ADR-0023_Relationship_Based_Approval_Authority.md` | 29346 | `23f249a64a999bc5297304ec60f7c8bc2d348baa0bb542b2ac3c842b8c3bacfe` |
| `07_ADR/ADR-0024_Approval_Route_Generations_And_High_Risk_Criterion.md` | 12796 | `6b88e029a7f4427acf60afbdf7ee2233428a5bcb3e344e5c3aa1dca8fc727d50` |
| `07_ADR/ADR-0025_Approval_Delegation.md` | 12768 | `0bd71dfe25e57e49dc2b823fe0005f4c53a7f0701920edb9abcbd399108fef1a` |
| `07_ADR/ADR-0026_High_Risk_Approval_Constraints.md` | 8427 | `be058fece58f140da89c111f4d69f60f693ef5bc01edb6e9294ed7f26b204cb9` |
| `07_ADR/ADR-0027_Browser_Security_Headers.md` | 13392 | `947f4403b740ffb1dba1a1f4b9f4d38724b9ead574ac72fff743edb8c6b8e245` |
| `07_ADR/ADR-0028_Local_Object_Storage_Replacement.md` | 9826 | `6f0c03c9efbade5cdc666c0cb5000753452bdc54fbaa4561cb8d3d48f8873e45` |
| `07_ADR/ADR-0029_CSP_Attachment_Upload_Origin.md` | 12589 | `ff4175bbf0f3f1e28269fbb143c9292a17c104c33a7f13718cf8e104ca30f063` |
| `07_ADR/ADR-0030_Knowledge_Rich_Text_Editing.md` | 10026 | `ebb6fa16483091ef0784230b6374d5aa35e2bb997dc27ac85852d7e646c4b38b` |
| `07_ADR/ADR-0031_Attachment_Integrity_and_Quarantine.md` | 9801 | `f6f7fd6207a3599f39bccaa2d332d369a503a5cd95b301604f41dded4de28b3f` |
| `07_ADR/ADR-0032_Local_Stack_Loopback_Only_Ports.md` | 4189 | `df92f9ec760f6615c2d8aaccefe9a16ab9f27831fac344706ee366d4dc7907fc` |
| `08_Runbooks/08.10_Audit_Export.md` | 1469 | `bb53a1a948cd80930b2c54fc35fa61cfde15402be7fe1343fe79b323fe93785a` |
| `08_Runbooks/08.11_Data_Reconciliation.md` | 1469 | `66e555c4385a67399c03768b05450f30a69ae382b54ae23db9b4dfe526ef49ab` |
| `08_Runbooks/08.12_Security_Incident.md` | 1502 | `073b4046e12371a776cfa1d45ce7f2f3cc9563e2755dfcabc1d8a1398b9743c6` |
| `08_Runbooks/08.13_Break_Glass_Runbook.md` | 5283 | `0f8da01e703d47125cb30827be78e09797fcf41c650d8e8019d62ecebbe505d0` |
| `08_Runbooks/08.14_Attachment_Integrity_Backfill.md` | 3135 | `221b1b6a9abd80196619ef95cf489bea67eba09bd05d7d5334388556e113e8aa` |
| `08_Runbooks/08.1_Deployment_Runbook.md` | 12604 | `2b6ed3892431b6324291b243a04fd476dd452f0c65bc6dba238bab845c64b42c` |
| `08_Runbooks/08.2_Backup_and_Restore_Runbook.md` | 6266 | `89de0b30368141562493373bc2c488221882dd8e59673ad3d6a8749e397be15f` |
| `08_Runbooks/08.3_SOLVI_Incident_Response.md` | 10758 | `0e0b9c4cda3ef99a6d8ad0f6f62773384f26da1126cb23a8721b5ac712749aa5` |
| `08_Runbooks/08.4_OIDC_Outage_Runbook.md` | 1447 | `debe079fa51ec66b6e7037666a244f980884f31049c360089bc76058c8b2eca8` |
| `08_Runbooks/08.5_SCIM_Failure_Runbook.md` | 1477 | `54fa94736502b13cbe3c9cddacfa5247d6d5b4671e7d6ae165345dae1fddf141` |
| `08_Runbooks/08.6_SOLVI_Run_Failure.md` | 6540 | `def8e9d08702cd59e5b67fe25f338e8a6054a1ccacee44e3ea7d82a22e205a58` |
| `08_Runbooks/08.7_Executor_Credential_Rotation.md` | 1477 | `f6e8d9fb9ce2960d4f73a0bcc3908c7f5ea22d392fd17cccd1a1001ddfa524c8` |
| `08_Runbooks/08.8_AI_Kill_Switch.md` | 1479 | `07da36a1a8b4b420c7dcce9c02695da23ea184737a21e90c0947c7c9b416ea3a` |
| `08_Runbooks/08.9_Migration_Rollback.md` | 1476 | `905cc037ec2693c789c8b14b30e7ce6faaff7c58b3c2529d46a6ef8b1c2df0e1` |
| `09_Templates/09.10_Knowledge_Article_Template.md` | 764 | `72ba0318a55af68e22f7567c609ac63213bf27e2bd052e88aef4dc46ca219eaa` |
| `09_Templates/09.11_Catalog_Item_Template.md` | 785 | `ab055754cfb6b62b184882aba93723d6ea35d2409e8a3822418d77a1d734c7bc` |
| `09_Templates/09.12_Change_Record_Template.md` | 794 | `b974cbe5d469088ba3513b058c998b5c015a1ab18eb1f8726a6e923123cf455b` |
| `09_Templates/09.1_ADR_Template.md` | 3133 | `e0d839f9b1a1e29492fb4397d97f3fb54997be6b589ed5af2dd604d7d221b8f6` |
| `09_Templates/09.2_WorkPackage_Template.md` | 3790 | `b2407cb5eae085cd8db09e095236293dbee706c55c09d429f4ce60ee418d3869` |
| `09_Templates/09.3_GitHub_Issue_Template.md` | 741 | `0057392601479b9002bcf51dfb1d87ea1788ae1b4c9461982ae1d49362ba28c1` |
| `09_Templates/09.4_PR_Template.md` | 761 | `cbafc0bf2664c2e8d291dca09fefc87b36f6d2c9b7b93dbc945063e5e8c22a29` |
| `09_Templates/09.5_Test_Case_Template.md` | 777 | `d4e7a6cc28332c7c8745df77607c5e4703977460f09c77db90c06547882b26ae` |
| `09_Templates/09.6_UAT_Scenario_Template.md` | 770 | `1ac0f3930388f2ec1ece39d98b261a73f0f6842340e01fe8f7101b98404bb040` |
| `09_Templates/09.7_Risk_Template.md` | 746 | `bbe1c9e92ed1c5870c68e8e795ec071c6f28a290302f99c8705f16dd8426e893` |
| `09_Templates/09.8_Decision_Log_Template.md` | 715 | `a7dc632615a8696437de37e254a60b2ad0ee9dd11b30437808e0f170c4a1b4f0` |
| `09_Templates/09.9_Runbook_Template.md` | 3154 | `ab86454ab408d20a5e716e6dd71859c912e8e9dfcd284091db1a06f70ccbc3f0` |
| `10_Research/10.10_Build_vs_Buy_TCO.md` | 1359 | `88d480ae3ac8847dc4f3d51cbafe9d830ea8bc0ffcfe2b5e63ae96d11e224eb2` |
| `10_Research/10.1_GLPI_iTop_Community_Constraints.md` | 1443 | `d93a9bbaf2799767cda49639b8e87dee30ca4617fdd6d7f4c16193b7a85e6fb8` |
| `10_Research/10.2_Freshservice_Function_Gap.md` | 1372 | `c5f604a22265d5f8bb206516b00fac150200e3d8ab17ea8cda6d734d46e14bb1` |
| `10_Research/10.3_OIDC_SCIM_Research.md` | 1320 | `ca3e5ca7a50f15f530a160be2139ceccd1c150c154e633c79097ae233fb06343` |
| `10_Research/10.4_Okta_Management_API_Research.md` | 1339 | `fb49111f387591f145c7c187dd43db4f79fa8b5a5d2abc64d6898359f48d4d92` |
| `10_Research/10.5_Microsoft_Graph_Research.md` | 1321 | `2fc4756c69358477e034a7998942f0f23282b91b65220ed0e3d59ae4bde1eafa` |
| `10_Research/10.6_Workflow_Engine_Research.md` | 1371 | `02fadb27ce52a734e11ab52f3ba76f125652113b43b8212977928f818a4b813f` |
| `10_Research/10.7_ITSM_Practice_Research.md` | 1353 | `184852f5a10e59d2474efaa5f3dd3599d89f664e3491df89dd0bdfa149c1e477` |
| `10_Research/10.8_AI_for_ITSM_Research.md` | 1313 | `f9aef3826e2c24fec9176a9fe43c9a85ea1c51a9b2b77caeb6ed2100559616cf` |
| `10_Research/10.9_PostgreSQL_RLS_and_MultiOrg.md` | 1318 | `58d1465069a01a5dc45ceec88894b3d97b40b2e9f5aaf4b3cae2cf9df0d1610d` |
| `11_UI_UX/11.10_Accessibility_and_Content.md` | 1642 | `1b7e8ad0c02383dd1edb828b46e76675f83c818150cf001e10cc1d5af16d7159` |
| `11_UI_UX/11.11_UI_State_and_Error_Model.md` | 6232 | `d5c744738981da075831fabacaecb1cd056bebca5f24f0c78b0102e99420cdbb` |
| `11_UI_UX/11.12_UI_Roadmap_and_Test.md` | 1631 | `fe76e12ceed5f49358219200b2e5fb179239f9c2afe81fa8746e1e9459d4bffa` |
| `11_UI_UX/11.13_Mockup_Asset_Index.md` | 3940 | `2373280b0f9cdd818d61813bf5568ef4769b9209eb2dd5012040f1631dd81ce2` |
| `11_UI_UX/11.1_UI_Strategy.md` | 1640 | `96b0a6215acaa2d8754d2685b91263f7e57ad0debfaadfc2bbde73d52263c55c` |
| `11_UI_UX/11.2_Information_Architecture.md` | 4725 | `a1a97e39e22e5088e0b9033c82f3fa16a306de8a7f8dfb275b67bd20c00c54b3` |
| `11_UI_UX/11.3_Design_System.md` | 5916 | `98909f06cabc6e0e39093288dbf9b53e16c2fe84020a4063ef6e0f2658dd6e78` |
| `11_UI_UX/11.4_User_Portal_Mockup.md` | 1690 | `6fcda3c44d2d5774da8d759d1a56109a5f8f9efbe968de3bb4e92d333873139c` |
| `11_UI_UX/11.5_Request_Flow.md` | 1542 | `3182d8d3687daabd73883c49f7110c45e3d42820f865d740c6c172ca014a123b` |
| `11_UI_UX/11.6_Incident_Flow.md` | 1658 | `773c2dfd4dced4624fb32d1058a15ec3665a305153f5bbd9e9b27bbf352e0f0e` |
| `11_UI_UX/11.7_Admin_Dashboard_Mockup.md` | 3216 | `b61759fdf4103d2589fd7bd03ce1251a3a9990a06df9e8618b292195019a1462` |
| `11_UI_UX/11.8_Ticket_Management_Mockup.md` | 3207 | `27f1609cd6b20a00883f55f20d54cc9bdc838eeccadb0a37c565235b5cc589d8` |
| `11_UI_UX/11.9_Admin_Settings_Mockup.md` | 4252 | `6a60fdf0562c75324c5bfe13c8d1b0044831aae5304a12209e1ed818992bbc88` |
| `99_Project_Files/99.10_Budget_and_TCO_Model.md` | 1545 | `cdb41a6c2291a9a55d24190fc3566eb0ed4d742a95e6bf1d29092e0574d3c118` |
| `99_Project_Files/99.11_Codex_Handoff.md` | 1497 | `d4ae4aab5cb6b6ed875f2b7c2e13fd9913841b180f9ab1a55da0e022ec7dbc9c` |
| `99_Project_Files/99.12_Codex_First_Prompt.md` | 3727 | `9bd0af8f362512556bfa1961499c858aed8233aa3acd17b09f8a41d7cb5e996a` |
| `99_Project_Files/99.13_Vault_Validation_Report.md` | 5072 | `763b86893fc1bfd944df516d2f582056f5ab227d34ed564d8d670eb2ae7cc562` |
| `99_Project_Files/99.1_Project_Charter.md` | 1618 | `d5ab4c80b5cf2c59f0a3ab2197a922e6c3fc5ba8eb846ec3af9821dbc06cb6ca` |
| `99_Project_Files/99.2_Assumptions_and_Constraints.md` | 1372 | `83af0468573706bd83a680c4e733e0040f93d2a714945d418ef6111a4eea2022` |
| `99_Project_Files/99.3_Risk_Register.md` | 2652 | `89379a0103d2629390332ee025f05fb21d4efb1fc5772aa6ca60ff407339994f` |
| `99_Project_Files/99.4_Decision_Log.md` | 48387 | `c5544ed83b12d8f3881cc4e9625fc182192fdd191a607923e51e778b6bd3dd0b` |
| `99_Project_Files/99.5_RACI.md` | 1264 | `01cb89afea01760e7ac8bdc2346e5b4dcc9174155942ac30ac62b5528d90fb47` |
| `99_Project_Files/99.6_Communication_and_Meeting_Cadence.md` | 1559 | `a31a3d6940debb89be254c8274dc5e0be0ca192b598d45817b786abb4347b3b3` |
| `99_Project_Files/99.7_Environment_and_Integration_Inventory.md` | 4563 | `058e1cba5c5a0ebaa7a7a2faedc8a37226a129ff742baf8f1355b5b2710b62a8` |
| `99_Project_Files/99.8_Migration_Inventory.md` | 1558 | `33fea831ba9d74e2b1c5e0f5f19ce3e30a6c27dd0f342d5d89b83e8cb8b0a1c2` |
| `99_Project_Files/99.9_Evidence_and_Audit_Plan.md` | 1534 | `7d8dc20c9683b22038bf8af7c56ed266b5b1b8881fefbe81502647b4eb2948c2` |
| `AGENTS.md` | 7220 | `9140be18c5a8c80d11af04b922da96e2cf74575a4e570f653a6f39e023bf18be` |
| `README.md` | 4994 | `f83388c6ef096e7d25b0559c0fca4b91f2e780793898a810a1d21f7673ddf0ae` |
| `assets/README.md` | 1428 | `bf711fb8fcea557559cd29eb761a6ed2ee362d1161005239eef0021db598ced5` |
| `assets/brand/SOLVI_Logo.svg` | 704 | `d9553179b43561a086434692a7bc2640cca0c23a92d535378424877ed6de0ba9` |
| `assets/references/Freshservice_Reference_Catalog.png` | 640140 | `feb150c574a92cd9b497680f82d9159e8fe83d3007d0fb4efca972ba0ad7b882` |
| `assets/references/Freshservice_Reference_Portal.png` | 424254 | `eebad45edd345b904928bb98cfd8c5744b971b1b00b8172c5b7634da5bb18afe` |
| `assets/references/Shirokuma_Vault_Structure.png` | 77239 | `59e9a9f4d73643851ea75c7a6c5207d51e42d16ad2e3b13bf9bc730a37f1d80b` |
| `assets/ui/SOLVI_Admin_Dashboard_v1.png` | 1263410 | `e2adc930bb570cf01c634c89af84d0cfff580418cf7cad8437e7a820b041c952` |
| `assets/ui/SOLVI_Admin_Settings_v1.png` | 1115712 | `7b4660412e2a34eb0327bf891ea6c0a24bef27006e7b836e44a15c45b5f29bd5` |
| `assets/ui/SOLVI_Operations_Mockup.html` | 365696 | `5b8e9148b959a8b8a3dada9d96e2266a567863f6ead16dbc3ea2215841e3474c` |
| `assets/ui/SOLVI_Ticket_Management_v1.png` | 1115012 | `2b2b6e98a194390ba4fc0d939df2f6dff4f50fe67405b5c3d9a59bf8abd65058` |
| `assets/ui/SOLVI_UI_v2_Mockup.html` | 23915 | `e3eb7c4e21536ef07942da9ec891a6ac9f0111d9b8226e4e72ee69b9580b4403` |
| `assets/ui/SOLVI_User_Portal_Home_v1.png` | 1247438 | `50433411a5d58bb162df6e5daf0da614179f22211e171115d3a578300697058a` |
