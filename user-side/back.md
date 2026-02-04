# 后端文档

**前端集成参考**: 访问 `<后端地址>/demo/index.html` 查看包含登录、获取用户信息、上传资源的完整示例代码。

---

## 认证与授权

本系统采用 **OAuth 2.0** 标准协议进行身份认证,集成 **Casdoor** 作为统一身份认证中心。

### OAuth 2.0 授权码流程

```plaintext
1. 用户访问前端应用
   └── 前端重定向到 GET /auth/authorize (携带 state、redirect_uri 等参数)

2. 后端返回 Casdoor 登录页面 URL
   └── 前端跳转到 Casdoor 登录页

3. 用户在 Casdoor 输入账号密码登录
   └── Casdoor 重定向回前端 (携带授权码 code 和 state)

4. 前端使用授权码换取访问令牌
   └── POST /auth/token (grant_type=authorization_code, code=xxx)

5. 后端验证授权码并返回令牌
   ├── 验证用户所属组织是否被禁用
   ├── 自动创建/更新本地用户记录
   ├── 验证用户是否被禁用
   ├── 返回 access_token
   └── 将 refresh_token 写入 HttpOnly Cookie

6. 前端携带 access_token 访问受保护的 API
   └── 请求头: Authorization: Bearer {access_token}

7. Token 过期后使用 refresh_token 刷新
   ├── POST /auth/token (grant_type=refresh_token)
   └── refresh_token 从 Cookie 中自动读取

8. 用户登出
   ├── POST /auth/logout (携带 Authorization: Bearer {access_token})
   ├── 后端将 access_token 加入黑名单使其立即失效，清除 Cookie 中的 refresh_token
   └── 前端清除本地存储的 access_token
```

### API 接口

| 接口                | 方法 | 说明                                                                         |
| ------------------- | ---- | ---------------------------------------------------------------------------- |
| `/auth/authorize` | GET  | OAuth2 授权端点,返回 Casdoor 登录页面重定向 URL                              |
| `/auth/token`     | POST | OAuth2 令牌端点,使用授权码换取访问令牌或刷新令牌（刷新令牌通过 Cookie 传递） |
| `/auth/logout`    | POST | 用户登出,注销访问令牌并清除刷新令牌                                          |

### 访问受保护的 API

所有需要认证的接口,前端需在请求头中携带访问令牌:

```http
Authorization: Bearer {access_token}
```

---

## 用户和组织

### 概念说明

体系中存在两套用户和组织表，它们是不同的概念：

1. **鉴权网关的用户/组织表**

   - 用于统一身份认证和权限管理
   - 存储账号密码、基本信息等认证相关数据
   - 由管理员在鉴权网关管理后台统一维护
2. **本应用的用户/组织业务表**

   - 存储与培训业务相关的数据
   - 例如：禁用状态、用户数量上限、学习记录等
   - 不包含密码等认证信息

### 数据同步机制

- **首次登录自动创建**: 用户或组织初次登录本应用时，系统会根据鉴权网关返回的组织名 (`owner`) 和用户名 (`name`) 自动创建对应的业务表记录
- **按需同步**: 业务表仅存储与本应用相关的字段，不会完整复制鉴权网关的用户/组织信息

### 订阅功能说明

本系统集成了应用大平台的订阅功能，企业组织需要在应用大平台开通订阅后，方可使用本培训系统。

**订阅流程：**

1. 系统管理员在应用大平台为企业开通「安全培训系统」订阅
2. 订阅成功后，该企业组织下的所有用户即可直接使用鉴权网关账号登录本系统
3. 系统将在用户首次登录时自动创建对应的业务表记录

**权限说明：**

- 未订阅的组织用户无法登录本系统
- 订阅到期后或停用该组织订阅，该组织用户将被禁止登录
- 续订后自动恢复访问权限

### 权限控制

- **组织禁用**: 可在本应用中禁用某个组织 (`blocked=true`)，禁用后该组织下所有用户无法登录本应用（但鉴权网关的账号仍有效）
- **用户禁用**: 可单独禁用某个用户，禁用后该用户无法登录本应用

### API 接口

#### 组织管理 (Organization)

| 接口                     | 方法  | 说明                             |
| ------------------------ | ----- | -------------------------------- |
| `/organization/{name}` | GET   | 获取组织详情                     |
| `/organization`        | GET   | 获取组织列表（分页）             |
| `/organization/{name}` | PATCH | 更新组织（禁用状态、用户数上限） |

#### 用户管理 (User)

| 接口                     | 方法  | 说明                 |
| ------------------------ | ----- | -------------------- |
| `/user/{owner}/{name}` | GET   | 获取用户详情         |
| `/user`                | GET   | 获取用户列表（分页） |
| `/user/{owner}/{name}` | PATCH | 更新用户（禁用状态） |

---

## 课程模块

课程模块是安全培训平台的核心功能，采用**课程 → 章节 → 课时 → 资源**的四级层次结构，支持灵活的内容组织和分类管理。

### 数据模型

```plaintext
分类 (Category)
    └── 课程 (Course) [多对多]
            └── 章节 (Chapter) [一对多]
                    └── 课时 (Lesson) [一对多]
                            └── 资源 (Resource) [一对多]
```

### 实际示例

以企业网络安全培训为例，完整的课程结构如下：

```plaintext
📁 分类：网络安全基础
    │
    └── 📚 课程：企业网络安全意识培训
            │
            ├── 📖 章节一：钓鱼邮件防范
            │       ├── 📝 课时1：什么是钓鱼邮件
            │       │       └── 🎬 视频：钓鱼邮件案例分析.mp4
            │       ├── 📝 课时2：如何识别钓鱼邮件
            │       │       └── 🎬 视频：钓鱼邮件特征讲解.mp4
            │       └── 📝 课时3：收到钓鱼邮件怎么办
            │               └── 🎬 视频：应急处理流程.mp4
            │
            ├── 📖 章节二：密码安全
            │       ├── 📝 课时1：密码设置规范
            │       └── 📝 课时2：双因素认证使用
            │
            └── 📖 章节三：数据安全与保密
                    ├── 📝 课时1：敏感数据分类
                    └── 📝 课时2：数据泄露防范

📁 分类：合规培训
    │
    └── 📚 课程：企业网络安全意识培训  ← (同一课程可属于多个分类)
```

### 功能说明

#### 1. 分类管理 (Category)

分类用于对课程进行归类，一个课程可以属于多个分类。

| 接口               | 方法   | 说明                 |
| ------------------ | ------ | -------------------- |
| `/category`      | POST   | 创建分类             |
| `/category/{id}` | GET    | 获取分类详情         |
| `/category`      | GET    | 获取分类列表（分页） |
| `/category/{id}` | PATCH  | 更新分类             |
| `/category/{id}` | DELETE | 删除分类             |

#### 2. 课程管理 (Course)

课程是培训内容的顶层容器，包含基本信息和分类关联。

| 接口             | 方法   | 说明                               |
| ---------------- | ------ | ---------------------------------- |
| `/course`      | POST   | 创建课程                           |
| `/course/full` | POST   | 创建完整课程结构（含章节和课时）   |
| `/course/{id}` | GET    | 获取课程详情                       |
| `/course`      | GET    | 获取课程列表（分页，可按分类筛选） |
| `/course/{id}` | PATCH  | 更新课程                           |
| `/course/{id}` | DELETE | 删除课程                           |

#### 3. 章节管理 (Chapter)

章节是课程的组成部分，用于组织课时内容。

| 接口              | 方法   | 说明                               |
| ----------------- | ------ | ---------------------------------- |
| `/chapter`      | POST   | 创建章节                           |
| `/chapter/{id}` | GET    | 获取章节详情                       |
| `/chapter`      | GET    | 获取章节列表（分页，可按课程筛选） |
| `/chapter/{id}` | PATCH  | 更新章节                           |
| `/chapter/{id}` | DELETE | 删除章节                           |

#### 4. 课时管理 (Lesson)

课时是章节下的具体学习单元。

| 接口             | 方法   | 说明                               |
| ---------------- | ------ | ---------------------------------- |
| `/lesson`      | POST   | 创建课时                           |
| `/lesson/{id}` | GET    | 获取课时详情                       |
| `/lesson`      | GET    | 获取课时列表（分页，可按章节筛选） |
| `/lesson/{id}` | PATCH  | 更新课时                           |
| `/lesson/{id}` | DELETE | 删除课时                           |

#### 5. 资源管理 (Resource)

资源是课时下的学习素材，支持视频和图片类型，使用阿里云VOD存储。

| 接口                                      | 方法   | 说明                                      |
| ----------------------------------------- | ------ | ----------------------------------------- |
| `/resource`                             | POST   | 创建资源（返回上传凭证）                  |
| `/resource/{id}`                        | GET    | 获取资源详情                              |
| `/resource`                             | GET    | 获取资源列表（分页，可按关联类型/ID筛选） |
| `/resource/{id}`                        | PATCH  | 更新资源                                  |
| `/resource/{id}`                        | DELETE | 删除资源                                  |
| `/resource/refresh-upload/{source_id}`  | POST   | 刷新资源上传凭证                          |
| `/resource/video-play-auth/{source_id}` | GET    | 获取视频播放凭证                          |

**资源类型说明：**

- 类型 (type): `1` 视频、`2` 图片
- 来源 (source): `vod` 阿里云VOD
- 关联类型 (related_type): `course` 课程、`chapter` 章节、`lesson` 课时

**资源与课程结构的关联：**

- **课程封面**：课程的 `cover_id` 字段引用资源表中**图片类型** (`type=2`) 的资源ID，用于展示课程封面图
- **课时视频**：课时的学习视频通过创建**视频类型** (`type=1`) 的资源并设置 `related_type=lesson`、`related_id=课时ID` 来关联

### 课程管理流程

```plaintext
1. 创建分类 (可选)
   └── POST /category
   
2. 创建课程
   └── POST /course (可关联分类)
   
3. 创建章节
   └── POST /chapter (关联课程)
   
4. 创建课时
   └── POST /lesson (关联章节)
   
5. 创建资源并上传视频
   ├── POST /resource (获取上传凭证)
   └── 前端使用凭证上传视频到阿里云VOD（文档可参考: https://help.aliyun.com/zh/vod/developer-reference/upload-sdk-for-javascript）

6. 上传大文件时刷新凭证 (可选)
   └── POST /resource/refresh-upload/{source_id} (上传凭证过期时刷新)

7. 播放视频
   ├── GET /resource/video-play-auth/{source_id} (获取播放凭证)
   └── 前端使用阿里云播放器SDK播放视频（文档可参考: https://help.aliyun.com/zh/vod/developer-reference/video-player-sdk-for-web-overview）
```

---

## 学习记录模块

学习记录模块用于追踪用户的课程学习进度，支持视频播放进度实时同步、学习状态管理和防作弊验证。系统通过心跳机制持续记录学习进度，确保学习数据的真实性和准确性。

| 接口                           | 方法 | 说明                                            |
| ------------------------------ | ---- | ----------------------------------------------- |
| `/learning-record/start`     | POST | 开始学习（创建学习记录）                        |
| `/learning-record/heartbeat` | POST | 心跳上报（定期更新学习进度）                    |
| `/learning-record/complete`  | POST | 完成学习（标记完成状态）                        |
| `/learning-record`           | GET  | 获取学习记录列表（可按用户/课时/章节/课程筛选） |

### 实际示例

以「钓鱼邮件防范」章节的视频课程学习为例：

```plaintext
员工张三学习「钓鱼邮件案例分析」视频（时长: 600秒）

1. 开始学习 (10:00:00)
   ├── 创建学习记录
   ├── current_position: 0秒
   ├── max_position: 0秒
   └── started_at: 2026-01-15 10:00:00

2. 心跳上报 (每30秒自动发送)
   ├── 10:00:30 → current_position: 30秒, max_position: 30秒 ✓
   ├── 10:01:00 → current_position: 60秒, max_position: 60秒 ✓
   ├── 10:01:30 → current_position: 85秒, max_position: 90秒 ✓ (允许5秒误差)
   ├── 10:02:00 → current_position: 200秒 ✗ 被限制为120秒 (防快进)
   └── ...

3. 暂停学习 (10:05:00)
   └── current_position: 250秒, max_position: 250秒

4. 恢复学习 (10:10:00, 暂停5分钟)
   └── 10:10:30 → current_position: 280秒 ✓ (允许合理的暂停)

5. 完成学习 (10:15:00)
   ├── current_position: 598秒
   ├── max_position: 598秒
   ├── 验证: 598秒 ≥ 600秒-5秒 ✓ (允许5秒偏差)
   └── completed_at: 2026-01-15 10:15:00
```

### 防作弊机制

学习记录模块内置了防作弊机制，通过基于物理时间的进度验证来防止用户通过技术手段作弊。

#### 核心原理

视频进度的增长速度不应超过实际时间的流逝速度（允许合理的网络延迟和误差）。

#### 防作弊算法

1. **心跳间隔验证**: 记录每次心跳的服务端时间戳
2. **进度增长限制**: 允许的最大进度增长 = 实际时间间隔 + 宽容值（5秒）
3. **超范围拦截**: 如果上报的进度超过允许范围，将被强制限制在允许的最大值
4. **完成条件验证**:
   - 心跳间隔不能超过60秒（防止心跳过期后直接完成）
   - 学习进度必须达到资源总时长（允许±5秒偏差）

#### 防作弊示例

| 作弊方式                 | 检测结果                                                    |
| ------------------------ | ----------------------------------------------------------- |
| **快进视频**       | 上次心跳100秒，10秒后上报200秒 → 被限制为115秒（100+10+5） |
| **2倍速播放**      | 上次心跳100秒，30秒后上报160秒 → 被限制为135秒（100+30+5） |
| **直接跳转结尾**   | 上次心跳50秒，5秒后上报3600秒 → 被限制为60秒（50+5+5）     |
| **修改客户端时间** | 服务端使用服务器时间计算，客户端时间无效                    |
| **心跳过期后完成** | 心跳间隔超过60秒 → 拒绝完成，需重新发送心跳                |
| **未达总时长完成** | max_position < 总时长-5秒 → 拒绝完成                       |

### 完整学习流程

```plaintext
【前端实现建议】

1. 播放器加载视频
   ├── GET /resource/video-play-auth/{source_id} (获取播放凭证)
   └── 使用阿里云播放器SDK播放视频

2. 用户点击播放视频
   └── POST /learning-record/start
       ├── 请求: { lesson_id: "xxx", resource_id: "xxx" }
       └── 响应: { started_at: "2026-01-15 10:00:00" }

3. 启动心跳定时器（每30秒发送一次）
   └── POST /learning-record/heartbeat
       ├── 请求: { 
       │     lesson_id: "xxx", 
       │     resource_id: "xxx", 
       │     current_position: 30 
       │   }
       └── 响应: { 
             heartbeat_at: "2026-01-15 10:00:30",
             current_position: 30,
             max_position: 30
           }

4. 视频播放到结尾
   └── POST /learning-record/complete
       ├── 请求: { 
       │     lesson_id: "xxx", 
       │     resource_id: "xxx", 
       │     current_position: 598 
       │   }
       └── 响应: { 
             completed_at: "2026-01-15 10:15:00",
             current_position: 598,
             max_position: 598
           }

---

【学习记录查询】

1. 查看某个课程的学习记录
   └── GET /learning-record?course_id=xxx

2. 查看某个用户的学习记录
   └── GET /learning-record?user_name=xxx

3. 查看某个课时的学习记录
   └── GET /learning-record?lesson_id=xxx
```

### 权限控制

- **超级管理员**: 可查看所有学习记录
- **企业管理员**: 只能查看本组织内用户的学习记录
- **普通用户**: 只能查看自己的学习记录

### 技术说明

1. **心跳间隔建议**: 前端建议设置30秒的心跳间隔，既能保证进度实时同步，又不会对服务器造成过大压力
2. **网络异常处理**: 如果心跳失败，前端应暂停播放并提示用户，避免进度丢失
3. **页面刷新恢复**: 前端可通过查询学习记录接口恢复上次的播放进度，建议结合localStorage缓存本地进度
4. **完成条件**: 建议在视频播放结束后调用结束学习接口，显示“学习完成”的提示

---

## 考试模块

考试模块提供完整的在线考试功能，支持题库管理、试卷组装、在线答题和自动评分。

### 数据模型

```
标签 (Tag) ←─[多对多]─→ 题目 (Question)
                              │
                              ↓ [多对多]
                        考试 (Exam) ─── 考试题目关联 (包含分值、顺序)
                              │
                              ↓ [一对多]
                        考试记录 (ExamRecord) ─── 试卷快照 (包含题目和答案)
```

### 实际示例

以「钓鱼邮件防范」章节的考试为例：

1. 题库中的题目示例

```json
// 单选题
{
  "type": 1,
  "content": "收到一封来自 'IT-Support@g00gle.com' 的邮件，要求您点击链接重置密码，您应该怎么做？",
  "options": [
    { "label": "立即点击链接重置密码", "value": "A" },
    { "label": "回复邮件询问详情", "value": "B" },
    { "label": "不点击链接，向IT部门核实", "value": "C" },
    { "label": "转发给同事帮忙判断", "value": "D" }
  ],
  "correct_answer": "C",
  "explanation": "发件人域名 'g00gle.com' 使用数字0伪装字母o，是典型的钓鱼邮件特征。应直接联系IT部门核实，切勿点击可疑链接。"
}

// 多选题
{
  "type": 2,
  "content": "以下哪些是钓鱼邮件的常见特征？（多选）",
  "options": [
    { "label": "发件人地址与官方域名不符", "value": "A" },
    { "label": "邮件内容包含紧急威胁性语言", "value": "B" },
    { "label": "要求提供密码或银行信息", "value": "C" },
    { "label": "邮件来自公司内部同事", "value": "D" }
  ],
  "correct_answer": ["A", "B", "C"],
  "explanation": "钓鱼邮件通常伪造发件人、制造紧迫感、索要敏感信息。注意：公司内部邮件也可能被伪造。"
}

// 判断题
{
  "type": 3,
  "content": "只要邮件显示的发件人是公司领导，就可以放心点击其中的链接。",
  "options": [
    { "label": "正确", "value": true },
    { "label": "错误", "value": false }
  ],
  "correct_answer": false,
  "explanation": "发件人显示名称可以被伪造，攻击者常冒充领导发送钓鱼邮件。应核实实际发件地址。"
}
```

1. 考试配置示例

```json
{
  "title": "钓鱼邮件防范测验",
  "description": "完成本章节学习后的知识检测",
  "total_score": 100,
  "pass_score": 60,
  "duration_minutes": 30,
  "max_attempts": 3,
  "is_question_random": true,
  "is_option_random": true,
  "related_type": "chapter",
  "related_id": "章节ID（钓鱼邮件防范）"
}
```

1. 用户考试流程

```
员工张三 → 完成「钓鱼邮件防范」章节学习 → 开始考试
    │
    ├── 系统生成试卷快照（题目随机排序、选项随机排序）
    ├── 计时30分钟
    ├── 答题并提交
    │
    └── 系统自动评分：85分 ✓ 通过（及格线60分）
        └── 可查看每道题的对错及解析
```

### 功能说明

#### 1. 题库管理 (Question)

题目是考试的基础元素，支持多种题型（单选题、多选题、判断题），可通过标签进行分类管理。

| 接口                | 方法   | 说明                                    |
| ------------------- | ------ | --------------------------------------- |
| `/question`       | POST   | 创建题目                                |
| `/question/batch` | POST   | 批量创建题目                            |
| `/question/{id}`  | GET    | 获取题目详情                            |
| `/question`       | GET    | 获取题目列表（分页，可按类型/标签筛选） |
| `/question/{id}`  | PATCH  | 更新题目                                |
| `/question/batch` | PATCH  | 批量更新题目（批量设置标签）            |
| `/question/{id}`  | DELETE | 删除题目                                |

#### 2. 标签管理 (Tag)

标签用于对题目进行分类，便于筛选和组织题库。

| 接口          | 方法   | 说明                 |
| ------------- | ------ | -------------------- |
| `/tag`      | POST   | 创建标签             |
| `/tag/{id}` | GET    | 获取标签详情         |
| `/tag`      | GET    | 获取标签列表（分页） |
| `/tag/{id}` | PATCH  | 更新标签             |
| `/tag/{id}` | DELETE | 删除标签             |

#### 3. 考试管理 (Exam)

考试定义了考试的基本配置和规则，可关联到课程、章节或课时。创建考试时可直接指定题目列表，包括每道题的分值和顺序。

| 接口                     | 方法   | 说明                           |
| ------------------------ | ------ | ------------------------------ |
| `/exam`                | POST   | 创建考试（可同时指定题目列表） |
| `/exam/{id}`           | GET    | 获取考试详情                   |
| `/exam`                | GET    | 获取考试列表（分页）           |
| `/exam/{id}/questions` | GET    | 获取考试题目列表（含题目详情） |
| `/exam/{id}`           | PATCH  | 更新考试（可更新题目列表）     |
| `/exam/{id}`           | DELETE | 删除考试                       |

**考试题目配置：**

创建或更新考试时，可通过 `questions` 字段指定题目：

```json
{
  "questions": [
    { "question_id": "uuid", "points": 10, "order": 1 },
    { "question_id": "uuid", "points": 5, "order": 2 }
  ]
}
```

#### 4. 考试记录 (ExamRecord)

记录用户的考试过程和结果。状态说明：`0` 进行中、`1` 已提交、`2` 已批阅。

| 接口                         | 方法 | 说明                                       |
| ---------------------------- | ---- | ------------------------------------------ |
| `/exam-record/start`       | POST | 开始考试（返回试卷快照）                   |
| `/exam-record/{id}/submit` | POST | 提交考试（自动评分）                       |
| `/exam-record/{id}`        | GET  | 获取考试记录详情（含试卷快照和答案）       |
| `/exam-record`             | GET  | 获取考试记录列表（可按考试/用户/状态筛选） |

**试卷快照说明：**

开始考试时，系统会生成试卷快照保存在考试记录中，包含：

- 考试配置信息（标题、总分、及格分、时长等）
- 题目快照（根据配置可能随机排序题目和选项）
- 答案记录（提交后包含用户答案、是否正确、得分）

### 考试完整流程

```plaintext
【管理员操作】

1. 创建标签 (可选)
   └── POST /tag (用于题目分类)

2. 创建题库
   ├── POST /question (创建单个题目)
   └── POST /question/batch (批量创建题目)

3. 创建考试（含题目配置）
   └── POST /exam (设置考试规则，同时指定题目列表和分值)

4. 调整考试题目 (可选)
   └── PATCH /exam/{id} (更新题目列表、分值、顺序)

5. 查看考试题目
   └── GET /exam/{id}/questions (获取考试题目详情)

---

【用户操作】

1. 开始考试
   ├── POST /exam-record/start
   └── 返回试卷快照（题目内容、选项，不含正确答案）

2. 答题
   └── 前端本地记录答案

3. 提交考试
   ├── POST /exam-record/{id}/submit (提交所有答案)
   └── 系统自动评分，返回成绩和是否通过

4. 查看结果
   └── GET /exam-record/{id} (查看考试记录详情，含试卷快照和答题详情)

---

【管理员查看】

1. 查看所有考试记录
   └── GET /exam-record (可按考试ID/用户名/状态筛选)
```

### 考试评分逻辑

1. 用户提交答案后，系统自动对比每道题的用户答案与正确答案
2. 答对得该题满分，答错得0分
3. 累计所有题目得分作为总分
4. 与及格分数对比判断是否通过
5. 更新考试记录状态为"已提交"

---

## 数据关联与完整性约束

系统实现了严格的数据关联完整性约束，确保删除或更新操作不会导致数据孤立或引用失效。

### 表关联关系图

```mermaid
erDiagram
    Category ||--o{ CourseCategory : "多对多"
    Course ||--o{ CourseCategory : "多对多"
    Course ||--o{ Chapter : "一对多"
    Course }o--|| Resource : "封面 cover_id"
  
    Chapter ||--o{ Lesson : "一对多"
  
    Lesson }o--|| Resource : "封面 cover_id"
    Lesson ||--o{ Resource : "关联资源 related_id"
    Lesson ||--o{ LearningRecord : "一对多"
  
    Resource ||--o{ LearningRecord : "一对多"
  
    Tag ||--o{ QuestionTag : "多对多"
    Question ||--o{ QuestionTag : "多对多"
    Question ||--o{ ExamQuestion : "多对多"
  
    Exam ||--o{ ExamQuestion : "多对多"
    Exam ||--o{ ExamRecord : "一对多"
    Exam }o--o| Course : "related_type=course"
    Exam }o--o| Chapter : "related_type=chapter"
    Exam }o--o| Lesson : "related_type=lesson"

    Category {
        uuid id PK
        string name
    }
  
    Course {
        uuid id PK
        string title
        uuid cover_id FK
    }
  
    Chapter {
        uuid id PK
        uuid course_id FK
        string title
    }
  
    Lesson {
        uuid id PK
        uuid chapter_id FK
        uuid cover_id FK
        string title
    }
  
    Resource {
        uuid id PK
        int type
        string related_type
        uuid related_id
    }
  
    LearningRecord {
        uuid lesson_id PK
        uuid resource_id PK
        string user PK
    }
  
    Tag {
        uuid id PK
        string name
    }
  
    Question {
        uuid id PK
        int type
        text content
    }
  
    Exam {
        uuid id PK
        string title
        string related_type
        uuid related_id
    }
  
    ExamRecord {
        uuid id PK
        uuid exam_id FK
        string user
        int status
    }
```

### 删除操作约束

删除操作会严格检查关联数据，存在关联时将**拒绝删除**：

| 实体           | 删除前检查           | 限制     |
| -------------- | -------------------- | -------- |
| **课程** | 是否存在关联章节     | 无法删除 |
| **课程** | 是否存在关联考试     | 无法删除 |
| **章节** | 是否存在关联课时     | 无法删除 |
| **章节** | 是否存在关联考试     | 无法删除 |
| **课时** | 是否存在关联考试     | 无法删除 |
| **课时** | 是否存在关联学习记录 | 无法删除 |
| **题目** | 是否存在关联考试     | 无法删除 |
| **标签** | 是否存在关联题目     | 无法删除 |
| **资源** | 是否被课程引用为封面 | 无法删除 |
| **资源** | 是否被课时引用为封面 | 无法删除 |
| **资源** | 是否存在关联学习记录 | 无法删除 |
| **分类** | 是否存在关联课程     | 无法删除 |

### 删除操作的级联清理

删除操作成功时，会自动清理相关的关联数据：

| 实体           | 级联清理                                                         |
| -------------- | ---------------------------------------------------------------- |
| **课程** | 取消关联的封面资源 (resource.related_id=null)、删除课程-分类关联 |
| **课时** | 取消关联的资源 (resource.related_id=null)                        |
| **考试** | 删除考试-题目关联                                                |
| **题目** | 删除题目-标签关联                                                |

### 更新操作的关联处理

更新封面等关联资源时，会自动处理新旧关联：

| 实体           | 更新操作      | 关联处理                                   |
| -------------- | ------------- | ------------------------------------------ |
| **课程** | 更新 cover_id | 先取消旧封面资源关联，再设置新封面资源关联 |
| **课时** | 更新 cover_id | 先取消旧封面资源关联，再设置新封面资源关联 |

### 推荐的删除顺序

如需删除完整的课程结构，建议按以下顺序操作：

```plaintext
1. 删除关联的考试记录
2. 删除关联的考试
3. 删除关联的学习记录 (如有)
4. 取消课时关联的资源 或 删除资源
5. 删除课时
6. 删除章节
7. 删除课程
8. 删除分类 (如无其他课程关联)
```
组织
获取分页组织列表
接口信息
接口名称：获取分页组织
请求方式：GET
请求路径：/api/v1/organization
接口分类：组织管理模块
环境地址：http://10.1.2.237:17890（测试环境）
状态：已发布
请求参数
page - 页码（可选）
类型：integer
默认值：1
说明：页码，从第1页开始
page_size - 每页数量（可选）
类型：integer
默认值：10
说明：每页显示的数据条数
sort - 排序（可选）
类型：string
示例：-created_at
说明：排序条件，多个条件用英文逗号分隔，-前缀表示降序。例如：-created_at 表示按创建时间降序排列
响应结果
成功状态码：200
返回数据结构：{
  "code": 0,
  "message": "提示信息",
  "data": {
    "page_info": {
      "page": 1,
      "page_size": 10,
      "total": 100,
      "page_count": 10
    },
    "rows": [
      {
        "name": "org-001",
        "display_name": "技术部",
        "max_user_count": 100,
        "blocked": false,
        "created_at": "2024-01-15T10:30:00Z",
        "updated_at": "2024-01-20T14:20:00Z"
      }
    ]
  }
}

字段说明
响应通用字段：
code：错误码，0表示成功，其他值为具体错误码
message：提示信息
data：返回数据对象
data.page_info 分页信息：
page：当前页码
page_size：每页数量
total：总记录数
page_count：总页数
data.rows 组织列表项：
name：组织唯一标识符（字符串）
display_name：组织显示名称（字符串）
max_user_count：最大用户数限制，-1表示不限制（整数）
blocked：是否被禁用，true为禁用，false为正常（布尔值）
created_at：创建时间（时间字符串）
updated_at：最后更新时间（时间字符串）
使用示例
请求示例：
GET http://10.1.2.237:17890/api/v1/organization?page=1&page_size=20&sort=-created_at
场景说明：获取第1页数据，每页20条，按创建时间倒序排列（最新的排在最前面）

获取组织详情
接口信息
接口名称：获取组织详情
请求方式：GET
请求路径：/api/v1/organization/{name}
接口分类：组织管理模块
环境地址：http://10.1.2.237:17890（测试环境）
状态：已发布
请求参数
name - 组织唯一标识符（必填）
位置：URL路径参数
类型：string
说明：组织的唯一标识符，用于指定要查询的具体组织
响应结果
成功状态码：200
返回数据结构：{
  "code": 0,
  "message": "提示信息",
  "data": {
    "name": "org-001",
    "display_name": "技术部",
    "max_user_count": 100,
    "blocked": false,
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-20T14:20:00Z"
  }
}
字段说明
响应通用字段：
code：错误码，0表示成功，其他值为具体错误码
message：提示信息
data：返回数据对象，包含组织的详细信息
data 组织详情字段：
name：组织唯一标识符（字符串）
display_name：组织显示名称（字符串）
max_user_count：最大用户数限制，-1表示不限制（整数）
blocked：是否被禁用，true为禁用，false为正常（布尔值）
created_at：创建时间（时间字符串）
updated_at：最后更新时间（时间字符串）
使用示例
请求示例：
GET http://10.1.2.237:17890/api/v1/organization/tech-dept
响应示例：{
  "code": 0,
  "message": "success",
  "data": {
    "name": "tech-dept",
    "display_name": "技术部",
    "max_user_count": -1,
    "blocked": false,
    "created_at": "2023-06-01T09:00:00Z",
    "updated_at": "2024-01-15T16:30:00Z"
  }
}

更新组织
接口信息
接口名称：更新组织
请求方式：PATCH
请求路径：/api/v1/organization/{name}
接口分类：组织管理模块
环境地址：http://10.1.2.237:17890（测试环境）
状态：已发布
请求参数
路径参数
name - 组织唯一标识符（必填）
位置：URL路径参数
类型：string
说明：要更新的组织的唯一标识符
请求体参数
max_user_count - 最大用户数（可选）
类型：integer
取值范围：-1 ~ 10000
说明：组织允许的最大用户数量，-1表示不限制，最大不超过10000人
blocked - 是否禁用（可选）
类型：boolean
说明：设置组织是否被禁用，true为禁用，false为启用
请求示例：{
  "max_user_count": 500,
  "blocked": false
}
响应结果
成功状态码：200
返回数据结构：{
  "code": 0,
  "message": "提示信息",
  "data": {}
}
字段说明
响应通用字段：
code：错误码，0表示成功，其他值为具体错误码
message：提示信息
data：返回数据对象，此接口data为空对象

获取资源详情
接口信息
接口名称：获取资源详情
请求方式：GET
请求路径：/api/v1/resource/{id}
接口分类：资源管理模块
环境地址：http://10.1.2.237:17890（测试环境）
状态：已发布
请求参数
id - 资源ID（必填）
位置：URL路径参数
类型：string
格式：UUID 格式，正则表达式 ^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$
说明：资源的唯一标识符，标准 UUID 格式
响应结果
成功状态码：200
返回数据结构：{
  "code": 0,
  "message": "提示信息",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "安全生产培训视频",
    "description": "2024年度安全生产规范培训",
    "related_type": "course",
    "related_id": "course-001",
    "type": 1,
    "source": "vod",
    "source_id": "video-123456789",
    "duration": 3600.5,
    "cover_image": "https://example.com/cover.jpg",
    "url": null,
    "source_status": "Normal",
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-20T14:20:00Z",
    "created_by": "admin",
    "updated_by": "admin"
  }
}
字段说明
响应通用字段：
code：错误码，0表示成功，其他值为具体错误码
message：提示信息
data：返回数据对象，包含资源的详细信息
data 资源详情字段：
基础信息：
id：资源ID（字符串，UUID格式）
title：资源标题（字符串）
description：资源描述（字符串）
关联信息：
related_type：关联类型（字符串）
可选值：chapter（章节）、course（课程）、lesson（课时）
说明：表示该资源关联的业务对象类型
related_id：关联ID（字符串）
说明：关联业务对象的唯一标识符
资源类型：
type：资源类型（整数）
可选值：1（视频）、2（图片）
说明：区分资源的媒体类型
来源信息：
source：来源（字符串）
可选值：vod（阿里云VOD）
说明：资源存储的服务提供商
source_id：来源ID（字符串）
说明：第三方平台的资源标识，如阿里云VOD的VideoId、ImageId
source_status：来源状态（字符串）
可选值：
Uploading：上传中
UploadFail：上传失败
UploadSucc：上传完成
Transcoding：转码中
TranscodeFail：转码失败
Blocked：屏蔽
Normal：正常
视频专有字段：
duration：时长（浮点数）
单位：秒
说明：视频资源的播放时长
cover_image：封面图片URL（字符串）
说明：视频的封面预览图地址
图片专有字段：
url：图片访问地址（字符串）
说明：图片资源的直接访问链接
审计字段：
created_at：创建时间（时间字符串）
updated_at：更新时间（时间字符串）
created_by：创建人（字符串）
updated_by：更新人（字符串）
使用示例
请求示例：
GET http://10.1.2.237:17890/api/v1/resource/550e8400-e29b-41d4-a716-446655440000
视频资源响应示例：
{
  "code": 0,
  "message": "success",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "消防安全培训",
    "description": "工厂消防安全操作规范讲解",
    "related_type": "lesson",
    "related_id": "lesson-001",
    "type": 1,
    "source": "vod",
    "source_id": "b8b9c10d11e12f131415161718192021",
    "duration": 1800.0,
    "cover_image": "https://vod.example.com/cover/b8b9c10d.jpg",
    "url": null,
    "source_status": "Normal",
    "created_at": "2024-01-10T08:00:00Z",
    "updated_at": "2024-01-10T08:30:00Z",
    "created_by": "teacher001",
    "updated_by": "teacher001"
  }
}
图片资源响应示例：{
  "code": 0,
  "message": "success",
  "data": {
    "id": "660e8400-e29b-41d4-a716-446655440001",
    "title": "安全标识图示",
    "description": "常见安全警示标识说明图",
    "related_type": "chapter",
    "related_id": "chapter-002",
    "type": 2,
    "source": "vod",
    "source_id": "img-abcdef123456",
    "duration": null,
    "cover_image": null,
    "url": "https://vod.example.com/image/img-abcdef123456.jpg",
    "source_status": "Normal",
    "created_at": "2024-01-12T10:00:00Z",
    "updated_at": "2024-01-12T10:00:00Z",
    "created_by": "designer001",
    "updated_by": "designer001"
  }
}
注意事项
id 参数必须为标准的 UUID 格式（8-4-4-4-12 的十六进制字符串）
视频资源和图片资源的专有字段互斥：
视频资源：duration 和 cover_image 有值，url 为 null
图片资源：url 有值，duration 和 cover_image 为 null
source_status 为 Normal 时资源可正常访问，其他状态可能需要等待处理或存在异常
当前仅支持阿里云VOD作为资源存储源

获取视频播放凭证
接口信息
接口名称：获取视频播放凭证
请求方式：GET
请求路径：/api/v1/resource/video-play-auth/{source_id}
接口分类：资源管理模块
环境地址：http://10.1.2.237:17890（测试环境）
状态：已发布
请求参数
source_id - 来源ID（必填）
位置：URL路径参数
类型：string
说明：第三方平台的资源标识，如阿里云VOD的VideoId
响应结果
成功状态码：200
返回数据结构：{
  "code": 0,
  "message": "提示信息",
  "data": {
    "play_auth": "eyJTZWN1cml0eVRva2VuIjoi..."
  }
}
字段说明
响应通用字段：
code：错误码，0表示成功，其他值为具体错误码
message：提示信息
data：返回数据对象，包含视频播放凭证
data 播放凭证字段：
play_auth：视频播放凭证（字符串）
说明：用于客户端播放视频的授权凭证，如阿里云VOD的PlayAuth
使用示例
请求示例：
GET http://10.1.2.237:17890/api/v1/resource/video-play-auth/b8b9c10d11e12f131415161718192021
响应示例：{
  "code": 0,
  "message": "success",
  "data": {
    "play_auth": "eyJTZWN1cml0eVRva2VuIjoiQ0FJU2h3TjZ..."
  }
}
注意事项
source_id 为必填参数，必须是有效的第三方平台资源ID
播放凭证通常具有时效性，建议在使用前实时获取
获取的 play_auth 需要配合相应的播放器SDK使用（如阿里云VOD播放器）
如果资源不存在或状态异常（如转码中、被屏蔽），可能无法获取有效的播放凭证
该接口仅适用于视频资源，图片资源无需播放凭证


---

## 获取分页资源列表

### 接口信息

- **接口名称**：获取分页资源
- **请求方式**：GET
- **请求路径**：`/api/v1/resource`
- **接口分类**：资源管理模块
- **环境地址**：`http://10.1.2.237:17890`（测试环境）
- **状态**：已发布

---

### 请求参数

**related_type** - 按关联类型筛选（可选）
- 位置：Query参数
- 类型：string
- 可选值：`chapter`（章节）、`course`（课程）、`lesson`（课时）
- 说明：根据资源关联的业务对象类型进行筛选

**related_id** - 按关联ID筛选（可选）
- 位置：Query参数
- 类型：string
- 格式：UUID格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：根据关联业务对象的ID进行筛选

**type** - 按类型筛选（可选）
- 位置：Query参数
- 类型：integer
- 可选值：`1`（视频）、`2`（图片）
- 说明：根据资源媒体类型进行筛选

**source** - 按来源筛选（可选）
- 位置：Query参数
- 类型：string
- 可选值：`vod`（阿里云VOD）
- 说明：根据资源存储的服务提供商进行筛选

**all** - 是否获取全部（可选）
- 位置：Query参数
- 类型：boolean
- 默认值：false
- 说明：设置为true时获取全部数据，忽略分页参数

**page** - 页码（可选）
- 位置：Query参数
- 类型：integer
- 默认值：1
- 说明：页码，从第1页开始

**page_size** - 每页数量（可选）
- 位置：Query参数
- 类型：integer
- 默认值：10
- 说明：每页显示的数据条数

**sort** - 排序（可选）
- 位置：Query参数
- 类型：string
- 示例：`-created_at`
- 说明：排序条件，多个条件用英文逗号分隔，`-`前缀表示降序。例如：`-created_at` 表示按创建时间降序排列

---

### 响应结果

**成功状态码**：200

**返回数据结构**：

```json
{
  "code": 0,
  "message": "提示信息",
  "data": {
    "page_info": {
      "page": 1,
      "page_size": 10,
      "total": 100,
      "page_count": 10
    },
    "rows": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "title": "安全生产培训视频",
        "description": "2024年度安全生产规范培训",
        "related_type": "course",
        "related_id": "course-001",
        "type": 1,
        "source": "vod",
        "source_id": "video-123456789",
        "duration": 3600.5,
        "cover_image": "https://example.com/cover.jpg",
        "url": null,
        "source_status": "Normal",
        "created_at": "2024-01-15T10:30:00Z",
        "updated_at": "2024-01-20T14:20:00Z",
        "created_by": "admin",
        "updated_by": "admin"
      }
    ]
  }
}
```

---

### 字段说明

**响应通用字段**：

- **code**：错误码，0表示成功，其他值为具体错误码
- **message**：提示信息
- **data**：返回数据对象

**data.page_info 分页信息**：

- **page**：当前页码
- **page_size**：每页数量
- **total**：总记录数
- **page_count**：总页数

**data.rows 资源列表项**：

**基础信息**：

- **id**：资源ID（字符串，UUID格式）
- **title**：资源标题（字符串）
- **description**：资源描述（字符串）

**关联信息**：

- **related_type**：关联类型（字符串）
  - 可选值：`chapter`（章节）、`course`（课程）、`lesson`（课时）
- **related_id**：关联ID（字符串）

**资源类型**：

- **type**：资源类型（整数）
  - 可选值：`1`（视频）、`2`（图片）
- **source**：来源（字符串）
  - 可选值：`vod`（阿里云VOD）
- **source_id**：来源ID（字符串）
  - 说明：第三方平台的资源标识，如阿里云VOD的VideoId、ImageId

**视频专有字段**：

- **duration**：时长（浮点数），单位：秒
- **cover_image**：封面图片URL（字符串）

**图片专有字段**：

- **url**：图片访问地址（字符串）

**状态与审计**：

- **source_status**：来源状态（字符串）
  - 可选值：`Uploading`（上传中）、`UploadFail`（上传失败）、`UploadSucc`（上传完成）、`Transcoding`（转码中）、`TranscodeFail`（转码失败）、`Blocked`（屏蔽）、`Normal`（正常）
- **created_at**：创建时间（时间字符串）
- **updated_at**：更新时间（时间字符串）
- **created_by**：创建人（字符串）
- **updated_by**：更新人（字符串）

---

### 使用示例

**基础分页查询**：

```
GET http://10.1.2.237:17890/api/v1/resource?page=1&page_size=20&sort=-created_at
```

**按类型筛选**：

```
GET http://10.1.2.237:17890/api/v1/resource?type=1&source=vod&page=1&page_size=10
```

**按关联对象筛选**：

```
GET http://10.1.2.237:17890/api/v1/resource?related_type=course&related_id=550e8400-e29b-41d4-a716-446655440000
```

**获取全部数据**：

```
GET http://10.1.2.237:17890/api/v1/resource?all=true
```

---

### 安全认证

- 当前接口无需认证

---

### 注意事项

1. 筛选参数可以组合使用，例如同时指定 `type` 和 `source` 来查询特定类型的资源
2. `related_id` 必须使用标准的 UUID 格式
3. 设置 `all=true` 时将返回所有符合条件的数据，此时 `page` 和 `page_size` 参数无效
4. `sort` 参数支持多字段排序，例如：`sort=-created_at,title` 表示先按创建时间降序，再按标题升序
5. 视频资源和图片资源的专有字段互斥：
   - 视频资源：`duration` 和 `cover_image` 有值，`url` 为 null
   - 图片资源：`url` 有值，`duration` 和 `cover_image` 为 null
6. 时间字段使用 `gtime.Time` 格式（Go 语言时间库）

---

以下是整理好的 Markdown 格式：

---

## 获取课时详情

### 接口信息

- **接口名称**：获取课时详情
- **请求方式**：GET
- **请求路径**：`/api/v1/lesson/{id}`
- **接口分类**：课时管理模块
- **环境地址**：`http://10.1.2.237:17890`（测试环境）
- **状态**：已发布

---

### 请求参数

**id** - 课时ID（必填）
- 位置：URL路径参数
- 类型：string
- 格式：UUID 格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：课时的唯一标识符，标准 UUID 格式

---

### 响应结果

**成功状态码**：200

**返回数据结构**：

```json
{
  "code": 0,
  "message": "提示信息",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "chapter_id": "660e8400-e29b-41d4-a716-446655440001",
    "title": "安全生产基础概念",
    "description": "介绍安全生产的基本概念和重要性",
    "cover_id": "770e8400-e29b-41d4-a716-446655440002",
    "cover_url": "https://example.com/cover/lesson1.jpg",
    "order": 1,
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-20T14:20:00Z",
    "created_by": "admin",
    "updated_by": "admin"
  }
}
```

---

### 字段说明

**响应通用字段**：

- **code**：错误码，0表示成功，其他值为具体错误码
- **message**：提示信息
- **data**：返回数据对象，包含课时的详细信息

**data 课时详情字段**：

**基础信息**：

- **id**：课时ID（字符串，UUID格式）
- **chapter_id**：所属章节ID（字符串，UUID格式）
  - 说明：该课时所属的章节唯一标识符
- **title**：课时标题（字符串）
- **description**：课时描述（字符串）

**封面信息**：

- **cover_id**：封面图片资源ID（字符串，UUID格式）
  - 说明：关联的资源表中封面图片的唯一标识符
- **cover_url**：封面图片URL（字符串）
  - 说明：封面图片的直接访问地址

**排序信息**：

- **order**：排序顺序（整数）
  - 说明：课时在所属章节中的显示顺序，数值越小排序越靠前

**审计字段**：

- **created_at**：创建时间（时间字符串）
- **updated_at**：更新时间（时间字符串）
- **created_by**：创建人（字符串）
- **updated_by**：更新人（字符串）

---

### 使用示例

**请求示例**：

```
GET http://10.1.2.237:17890/api/v1/lesson/550e8400-e29b-41d4-a716-446655440000
```

**响应示例**：

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "chapter_id": "660e8400-e29b-41d4-a716-446655440001",
    "title": "消防安全知识入门",
    "description": "本课时介绍工厂消防安全的基本知识和应急处理方法",
    "cover_id": "770e8400-e29b-41d4-a716-446655440002",
    "cover_url": "https://vod.example.com/image/cover-lesson-001.jpg",
    "order": 1,
    "created_at": "2024-01-10T08:00:00Z",
    "updated_at": "2024-01-15T16:30:00Z",
    "created_by": "teacher001",
    "updated_by": "teacher001"
  }
}
```

---

### 安全认证

- 当前接口无需认证

---

### 注意事项

1. `id` 参数必须为标准的 UUID 格式（8-4-4-4-12 的十六进制字符串）
2. `chapter_id` 可用于关联查询所属章节的详细信息
3. `cover_id` 和 `cover_url` 提供了封面图片的两种引用方式：
   - `cover_id`：用于资源管理系统的内部引用
   - `cover_url`：用于前端直接展示图片
4. `order` 字段用于控制同一章节内课时的显示顺序
5. 时间字段使用 `gtime.Time` 格式（Go 语言时间库）
6. 如果课时不存在或已被删除，会返回相应的错误码

---
以下是整理好的 Markdown 格式：

---

## 获取分页课时列表

### 接口信息

- **接口名称**：获取分页课时列表
- **请求方式**：GET
- **请求路径**：`/api/v1/lesson`
- **接口分类**：课时管理模块
- **环境地址**：`http://10.1.2.237:17890`（测试环境）
- **状态**：已发布

---

### 请求参数

**page** - 页码（可选）
- 位置：Query参数
- 类型：integer
- 默认值：1
- 说明：页码，从第1页开始

**page_size** - 每页数量（可选）
- 位置：Query参数
- 类型：integer
- 默认值：10
- 说明：每页显示的数据条数

**sort** - 排序（可选）
- 位置：Query参数
- 类型：string
- 示例：`-created_at`
- 说明：排序条件，多个条件用英文逗号分隔，`-`前缀表示降序。例如：`-created_at` 表示按创建时间降序排列

**chapter_id** - 按章节ID筛选（可选）
- 位置：Query参数
- 类型：string
- 格式：UUID格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：根据所属章节的ID进行筛选

**title** - 课时标题（可选）
- 位置：Query参数
- 类型：string
- 说明：根据课时标题进行模糊查询

**all** - 是否获取全部（可选）
- 位置：Query参数
- 类型：boolean
- 默认值：false
- 说明：设置为true时获取全部数据，忽略分页参数

---

### 响应结果

**成功状态码**：200

**返回数据结构**：

```json
{
  "code": 0,
  "message": "提示信息",
  "data": {
    "page_info": {
      "page": 1,
      "page_size": 10,
      "total": 100,
      "page_count": 10
    },
    "rows": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "chapter_id": "660e8400-e29b-41d4-a716-446655440001",
        "title": "安全生产基础概念",
        "description": "介绍安全生产的基本概念和重要性",
        "cover_id": "770e8400-e29b-41d4-a716-446655440002",
        "cover_url": "https://example.com/cover/lesson1.jpg",
        "order": 1,
        "created_at": "2024-01-15T10:30:00Z",
        "updated_at": "2024-01-20T14:20:00Z",
        "created_by": "admin",
        "updated_by": "admin"
      }
    ]
  }
}
```

---

### 字段说明

**响应通用字段**：

- **code**：错误码，0表示成功，其他值为具体错误码
- **message**：提示信息
- **data**：返回数据对象

**data.page_info 分页信息**：

- **page**：当前页码
- **page_size**：每页数量
- **total**：总记录数
- **page_count**：总页数

**data.rows 课时列表项**：

**基础信息**：

- **id**：课时ID（字符串，UUID格式）
- **chapter_id**：所属章节ID（字符串，UUID格式）
- **title**：课时标题（字符串）
- **description**：课时描述（字符串）

**封面信息**：

- **cover_id**：封面图片资源ID（字符串，UUID格式）
- **cover_url**：封面图片URL（字符串）

**排序信息**：

- **order**：排序顺序（整数）
  - 说明：课时在所属章节中的显示顺序，数值越小排序越靠前

**审计字段**：

- **created_at**：创建时间（时间字符串）
- **updated_at**：更新时间（时间字符串）
- **created_by**：创建人（字符串）
- **updated_by**：更新人（字符串）

---

### 使用示例

**基础分页查询**：

```
GET http://10.1.2.237:17890/api/v1/lesson?page=1&page_size=20&sort=-created_at
```

**按章节筛选**：

```
GET http://10.1.2.237:17890/api/v1/lesson?chapter_id=660e8400-e29b-41d4-a716-446655440001
```

**按标题模糊查询**：

```
GET http://10.1.2.237:17890/api/v1/lesson?title=安全&page=1&page_size=10
```

**组合筛选**：

```
GET http://10.1.2.237:17890/api/v1/lesson?chapter_id=660e8400-e29b-41d4-a716-446655440001&title=基础&sort=order
```

**获取全部数据**：

```
GET http://10.1.2.237:17890/api/v1/lesson?all=true
```

---

### 安全认证

- 当前接口无需认证

---

### 注意事项

1. `chapter_id` 必须使用标准的 UUID 格式
2. `title` 参数支持模糊查询，将匹配包含该关键词的所有课时标题
3. 设置 `all=true` 时将返回所有符合条件的数据，此时 `page` 和 `page_size` 参数无效
4. `sort` 参数支持多字段排序，例如：`sort=order,-created_at` 表示先按排序顺序升序，再按创建时间降序
5. 建议查询特定章节的课时列表时，使用 `sort=order` 按显示顺序排序
6. 时间字段使用 `gtime.Time` 格式（Go 语言时间库）

---
以下是整理好的 Markdown 格式：

---

## 获取课程详情

### 接口信息

- **接口名称**：获取课程详情
- **请求方式**：GET
- **请求路径**：`/api/v1/course/{id}`
- **接口分类**：课程管理模块
- **环境地址**：`http://10.1.2.237:17890`（测试环境）
- **状态**：已发布

---

### 请求参数

**id** - 课程ID（必填）
- 位置：URL路径参数
- 类型：string
- 格式：UUID 格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：课程的唯一标识符，标准 UUID 格式

---

### 响应结果

**成功状态码**：200

**返回数据结构**：

```json
{
  "code": 0,
  "message": "提示信息",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "2024年度安全生产培训",
    "description": "全员必修的安全生产规范培训课程",
    "cover_id": "660e8400-e29b-41d4-a716-446655440001",
    "cover_url": "https://example.com/cover/course.jpg",
    "categories": [
      {
        "id": "770e8400-e29b-41d4-a716-446655440002",
        "name": "安全培训"
      },
      {
        "id": "880e8400-e29b-41d4-a716-446655440003",
        "name": "必修课程"
      }
    ],
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-20T14:20:00Z",
    "created_by": "admin",
    "updated_by": "admin"
  }
}
```

---

### 字段说明

**响应通用字段**：

- **code**：错误码，0表示成功，其他值为具体错误码
- **message**：提示信息
- **data**：返回数据对象，包含课程的详细信息

**data 课程详情字段**：

**基础信息**：

- **id**：课程ID（字符串，UUID格式）
- **title**：课程标题（字符串）
- **description**：课程描述（字符串）

**封面信息**：

- **cover_id**：封面图片资源ID（字符串，UUID格式）
  - 说明：关联的资源表中封面图片的唯一标识符
- **cover_url**：封面图片URL（字符串）
  - 说明：封面图片的直接访问地址

**分类信息**：

- **categories**：关联分类列表（数组）
  - 说明：该课程所属的分类信息，一个课程可以关联多个分类

**categories 数组项字段**：

- **id**：分类ID（字符串，UUID格式）
- **name**：分类名称（字符串）

**审计字段**：

- **created_at**：创建时间（时间字符串）
- **updated_at**：更新时间（时间字符串）
- **created_by**：创建人（字符串）
- **updated_by**：更新人（字符串）

---

### 使用示例

**请求示例**：

```
GET http://10.1.2.237:17890/api/v1/course/550e8400-e29b-41d4-a716-446655440000
```

**响应示例**：

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "title": "消防安全专项培训",
    "description": "针对工厂员工的消防安全知识专项培训课程，包含理论讲解和实操演示",
    "cover_id": "660e8400-e29b-41d4-a716-446655440001",
    "cover_url": "https://vod.example.com/image/cover-course-001.jpg",
    "categories": [
      {
        "id": "770e8400-e29b-41d4-a716-446655440002",
        "name": "消防安全"
      },
      {
        "id": "880e8400-e29b-41d4-a716-446655440003",
        "name": "专项培训"
      }
    ],
    "created_at": "2024-01-10T08:00:00Z",
    "updated_at": "2024-01-15T16:30:00Z",
    "created_by": "admin001",
    "updated_by": "admin001"
  }
}
```

---

### 安全认证

- 当前接口无需认证

---

### 注意事项

1. `id` 参数必须为标准的 UUID 格式（8-4-4-4-12 的十六进制字符串）
2. `categories` 为数组类型，一个课程可以关联多个分类，也可能为空数组
3. `cover_id` 和 `cover_url` 提供了封面图片的两种引用方式：
   - `cover_id`：用于资源管理系统的内部引用
   - `cover_url`：用于前端直接展示图片
4. 如果课程不存在或已被删除，会返回相应的错误码
5. 时间字段使用 `gtime.Time` 格式（Go 语言时间库）
6. 如需获取课程下的章节和课时列表，需要额外调用章节列表接口进行查询

---
以下是整理好的 Markdown 格式：

---

## 获取章节详情

### 接口信息

- **接口名称**：获取章节详情
- **请求方式**：GET
- **请求路径**：`/api/v1/chapter/{id}`
- **接口分类**：章节管理模块
- **环境地址**：`http://10.1.2.237:17890`（测试环境）
- **状态**：已发布

---

### 请求参数

**id** - 章节ID（必填）
- 位置：URL路径参数
- 类型：string
- 格式：UUID 格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：章节的唯一标识符，标准 UUID 格式

---

### 响应结果

**成功状态码**：200

**返回数据结构**：

```json
{
  "code": 0,
  "message": "提示信息",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "course_id": "660e8400-e29b-41d4-a716-446655440001",
    "title": "第一章：安全生产概述",
    "description": "介绍安全生产的基本概念、法律法规及企业责任",
    "order": 1,
    "created_at": "2024-01-15T10:30:00Z",
    "updated_at": "2024-01-20T14:20:00Z",
    "created_by": "admin",
    "updated_by": "admin"
  }
}
```

---

### 字段说明

**响应通用字段**：

- **code**：错误码，0表示成功，其他值为具体错误码
- **message**：提示信息
- **data**：返回数据对象，包含章节的详细信息

**data 章节详情字段**：

**基础信息**：

- **id**：章节ID（字符串，UUID格式）
- **course_id**：所属课程ID（字符串，UUID格式）
  - 说明：该章节所属的课程唯一标识符
- **title**：章节标题（字符串）
- **description**：章节描述（字符串）

**排序信息**：

- **order**：排序顺序（整数）
  - 说明：章节在所属课程中的显示顺序，数值越小排序越靠前

**审计字段**：

- **created_at**：创建时间（时间字符串）
- **updated_at**：更新时间（时间字符串）
- **created_by**：创建人（字符串）
- **updated_by**：更新人（字符串）

---

### 使用示例

**请求示例**：

```
GET http://10.1.2.237:17890/api/v1/chapter/550e8400-e29b-41d4-a716-446655440000
```

**响应示例**：

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "course_id": "660e8400-e29b-41d4-a716-446655440001",
    "title": "第二章：消防安全管理",
    "description": "详细讲解企业消防安全管理制度、消防设施使用方法及应急疏散流程",
    "order": 2,
    "created_at": "2024-01-10T08:00:00Z",
    "updated_at": "2024-01-12T10:30:00Z",
    "created_by": "teacher001",
    "updated_by": "teacher001"
  }
}
```

---

### 安全认证

- 当前接口无需认证

---

### 注意事项

1. `id` 参数必须为标准的 UUID 格式（8-4-4-4-12 的十六进制字符串）
2. `course_id` 可用于关联查询所属课程的详细信息
3. `order` 字段用于控制同一课程内章节的显示顺序
4. 如需获取章节下的课时列表，需要额外调用课时列表接口进行查询
5. 时间字段使用 `gtime.Time` 格式（Go 语言时间库）
6. 如果章节不存在或已被删除，会返回相应的错误码

---
以下是整理好的 Markdown 格式：

---

## 获取分页章节列表

### 接口信息

- **接口名称**：获取分页章节列表
- **请求方式**：GET
- **请求路径**：`/api/v1/chapter`
- **接口分类**：章节管理模块
- **环境地址**：`http://10.1.2.237:17890`（测试环境）
- **状态**：已发布

---

### 请求参数

**page** - 页码（可选）
- 位置：Query参数
- 类型：integer
- 默认值：1
- 说明：页码，从第1页开始

**page_size** - 每页数量（可选）
- 位置：Query参数
- 类型：integer
- 默认值：10
- 说明：每页显示的数据条数

**sort** - 排序（可选）
- 位置：Query参数
- 类型：string
- 示例：`-created_at`
- 说明：排序条件，多个条件用英文逗号分隔，`-`前缀表示降序。例如：`-created_at` 表示按创建时间降序排列

**course_id** - 按课程ID筛选（可选）
- 位置：Query参数
- 类型：string
- 说明：根据所属课程的ID进行筛选

**title** - 章节标题（可选）
- 位置：Query参数
- 类型：string
- 说明：根据章节标题进行模糊查询

**all** - 是否获取全部（可选）
- 位置：Query参数
- 类型：boolean
- 默认值：false
- 说明：设置为true时获取全部数据，忽略分页参数

---

### 响应结果

**成功状态码**：200

**返回数据结构**：

```json
{
  "code": 0,
  "message": "提示信息",
  "data": {
    "page_info": {
      "page": 1,
      "page_size": 10,
      "total": 50,
      "page_count": 5
    },
    "rows": [
      {
        "id": "550e8400-e29b-41d4-a716-446655440000",
        "course_id": "660e8400-e29b-41d4-a716-446655440001",
        "title": "第一章：安全生产概述",
        "description": "介绍安全生产的基本概念和重要性",
        "order": 1,
        "created_at": "2024-01-15T10:30:00Z",
        "updated_at": "2024-01-20T14:20:00Z",
        "created_by": "admin",
        "updated_by": "admin"
      }
    ]
  }
}
```

---

### 字段说明

**响应通用字段**：

- **code**：错误码，0表示成功，其他值为具体错误码
- **message**：提示信息
- **data**：返回数据对象

**data.page_info 分页信息**：

- **page**：当前页码
- **page_size**：每页数量
- **total**：总记录数
- **page_count**：总页数

**data.rows 章节列表项**：

**基础信息**：

- **id**：章节ID（字符串，UUID格式）
- **course_id**：所属课程ID（字符串，UUID格式）
- **title**：章节标题（字符串）
- **description**：章节描述（字符串）

**排序信息**：

- **order**：排序顺序（整数）
  - 说明：章节在所属课程中的显示顺序，数值越小排序越靠前

**审计字段**：

- **created_at**：创建时间（时间字符串）
- **updated_at**：更新时间（时间字符串）
- **created_by**：创建人（字符串）
- **updated_by**：更新人（字符串）

---

### 使用示例

**基础分页查询**：

```
GET http://10.1.2.237:17890/api/v1/chapter?page=1&page_size=20&sort=-created_at
```

**按课程筛选**：

```
GET http://10.1.2.237:17890/api/v1/chapter?course_id=660e8400-e29b-41d4-a716-446655440001
```

**按标题模糊查询**：

```
GET http://10.1.2.237:17890/api/v1/chapter?title=安全&page=1&page_size=10
```

**组合筛选**：

```
GET http://10.1.2.237:17890/api/v1/chapter?course_id=660e8400-e29b-41d4-a716-446655440001&title=概述&sort=order
```

**获取全部数据**：

```
GET http://10.1.2.237:17890/api/v1/chapter?all=true
```

---

### 安全认证

- 当前接口无需认证

---

### 注意事项

1. `course_id` 参数用于查询特定课程下的所有章节
2. `title` 参数支持模糊查询，将匹配包含该关键词的所有章节标题
3. 设置 `all=true` 时将返回所有符合条件的数据，此时 `page` 和 `page_size` 参数无效
4. `sort` 参数支持多字段排序，例如：`sort=order,-created_at` 表示先按排序顺序升序，再按创建时间降序
5. 建议查询特定课程的章节列表时，使用 `sort=order` 按显示顺序排序
6. 时间字段使用 `gtime.Time` 格式（Go 语言时间库）

---
以下是整理好的 Markdown 格式：

---

## 获取分页学习记录

### 接口信息

- **接口名称**：获取分页学习记录
- **请求方式**：GET
- **请求路径**：`/api/v1/learning-record`
- **接口分类**：学习记录模块
- **环境地址**：`http://10.1.2.237:17890`（测试环境）
- **状态**：已发布

---

### 请求参数

**lesson_id** - 课时ID（可选）
- 位置：Query参数
- 类型：string
- 格式：UUID格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：根据课时ID进行筛选

**resource_id** - 资源ID（可选）
- 位置：Query参数
- 类型：string
- 格式：UUID格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：根据资源ID进行筛选

**course_id** - 课程ID（可选）
- 位置：Query参数
- 类型：string
- 格式：UUID格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：根据课程ID进行筛选

**chapter_id** - 章节ID（可选）
- 位置：Query参数
- 类型：string
- 格式：UUID格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：根据章节ID进行筛选

**user** - 用户（可选）
- 位置：Query参数
- 类型：string
- 说明：根据用户名进行精确查询

**owner** - 组织（可选）
- 位置：Query参数
- 类型：string
- 说明：根据组织名称进行精确查询

**lesson_title** - 课时标题（可选）
- 位置：Query参数
- 类型：string
- 说明：根据课时标题进行模糊查询

**chapter_title** - 章节标题（可选）
- 位置：Query参数
- 类型：string
- 说明：根据章节标题进行模糊查询

**course_title** - 课程标题（可选）
- 位置：Query参数
- 类型：string
- 说明：根据课程标题进行模糊查询

**all** - 是否获取全部（可选）
- 位置：Query参数
- 类型：boolean
- 默认值：false
- 说明：设置为true时获取全部数据，忽略分页参数

**page** - 页码（可选）
- 位置：Query参数
- 类型：integer
- 默认值：1
- 说明：页码，从第1页开始

**page_size** - 每页数量（可选）
- 位置：Query参数
- 类型：integer
- 默认值：10
- 说明：每页显示的数据条数

**sort** - 排序（可选）
- 位置：Query参数
- 类型：string
- 示例：`-created_at`
- 说明：排序条件，多个条件用英文逗号分隔，`-`前缀表示降序。例如：`-created_at` 表示按创建时间降序排列

---

### 响应结果

**成功状态码**：200

**返回数据结构**：

```json
{
  "code": 0,
  "message": "提示信息",
  "data": {
    "page_info": {
      "page": 1,
      "page_size": 10,
      "total": 100,
      "page_count": 10
    },
    "rows": [
      {
        "owner": "tech-dept",
        "user": "zhangsan",
        "lesson_id": "550e8400-e29b-41d4-a716-446655440000",
        "resource_id": "660e8400-e29b-41d4-a716-446655440001",
        "current_position": 120,
        "max_position": 300,
        "started_at": "2024-01-15T10:30:00Z",
        "heartbeat_at": "2024-01-15T10:35:00Z",
        "completed_at": null,
        "course": {
          "id": "770e8400-e29b-41d4-a716-446655440002",
          "title": "2024年度安全生产培训"
        },
        "chapter": {
          "id": "880e8400-e29b-41d4-a716-446655440003",
          "title": "第一章：安全生产概述"
        },
        "lesson": {
          "id": "550e8400-e29b-41d4-a716-446655440000",
          "title": "安全生产基础概念"
        },
        "resource": {
          "id": "660e8400-e29b-41d4-a716-446655440001",
          "title": "安全生产培训视频",
          "duration": 1800.5
        }
      }
    ]
  }
}
```

---

### 字段说明

**响应通用字段**：

- **code**：错误码，0表示成功，其他值为具体错误码
- **message**：提示信息
- **data**：返回数据对象

**data.page_info 分页信息**：

- **page**：当前页码
- **page_size**：每页数量
- **total**：总记录数
- **page_count**：总页数

**data.rows 学习记录列表项**：

**关联标识**：

- **owner**：组织（字符串）
  - 说明：学习记录所属的组织标识
- **user**：用户（字符串）
  - 说明：学习记录所属的用户名
- **lesson_id**：课时ID（字符串，UUID格式）
- **resource_id**：资源ID（字符串，UUID格式）

**学习进度**：

- **current_position**：当前学习位置（整数）
  - 单位：秒
  - 说明：用户当前观看到的视频位置或学习进度
- **max_position**：最大学习位置（整数）
  - 单位：秒
  - 说明：用户历史观看到的最大进度位置，用于防止跳过后无法回看

**时间记录**：

- **started_at**：开始时间（时间字符串）
  - 说明：用户开始学习的具体时间
- **heartbeat_at**：最后心跳时间（时间字符串）
  - 说明：用户最后一次活跃的时间，用于判断学习状态
- **completed_at**：完成时间（时间字符串）
  - 说明：用户完成学习的具体时间，null表示未完成

**关联对象信息**：

- **course**：课程信息（对象）
  - **id**：课程ID（字符串）
  - **title**：课程标题（字符串）

- **chapter**：章节信息（对象）
  - **id**：章节ID（字符串）
  - **title**：章节标题（字符串）

- **lesson**：课时信息（对象）
  - **id**：课时ID（字符串）
  - **title**：课时标题（字符串）

- **resource**：资源信息（对象）
  - **id**：资源ID（字符串）
  - **title**：资源标题（字符串）
  - **duration**：资源时长（浮点数），单位：秒

---

### 使用示例

**基础分页查询**：

```
GET http://10.1.2.237:17890/api/v1/learning-record?page=1&page_size=20&sort=-started_at
```

**按用户查询**：

```
GET http://10.1.2.237:17890/api/v1/learning-record?user=zhangsan
```

**按课程筛选**：

```
GET http://10.1.2.237:17890/api/v1/learning-record?course_id=770e8400-e29b-41d4-a716-446655440002
```

**按标题模糊查询**：

```
GET http://10.1.2.237:17890/api/v1/learning-record?course_title=安全&lesson_title=基础
```

**组合筛选**：

```
GET http://10.1.2.237:17890/api/v1/learning-record?owner=tech-dept&user=zhangsan&completed_at=null
```

**获取全部数据**：

```
GET http://10.1.2.237:17890/api/v1/learning-record?all=true
```

---

### 安全认证

- 当前接口无需认证

---

### 注意事项

1. 所有ID参数（`lesson_id`、`resource_id`、`course_id`、`chapter_id`）必须使用标准的 UUID 格式
2. `user` 和 `owner` 参数为精确匹配，`lesson_title`、`chapter_title`、`course_title` 参数为模糊匹配
3. 设置 `all=true` 时将返回所有符合条件的数据，此时 `page` 和 `page_size` 参数无效
4. `sort` 参数支持多字段排序，例如：`sort=-started_at,max_position` 表示先按开始时间降序，再按最大进度升序
5. `completed_at` 为 null 表示学习未完成，可用于筛选进行中的学习记录
6. `current_position` 和 `max_position` 单位为秒，可用于计算学习进度百分比
7. 时间字段使用 `gtime.Time` 格式（Go 语言时间库）

---
以下是整理好的 Markdown 格式：

---

## 开始学习

### 接口信息

- **接口名称**：开始学习
- **请求方式**：POST
- **请求路径**：`/api/v1/learning-record/start`
- **接口分类**：学习记录模块
- **环境地址**：`http://10.1.2.237:17890`（测试环境）
- **状态**：已发布

---

### 请求参数

**请求体参数**：

**lesson_id** - 课时ID（必填）
- 类型：string
- 格式：UUID 格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：要学习的课时唯一标识符

**resource_id** - 资源ID（必填）
- 类型：string
- 格式：UUID 格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：要学习的资源唯一标识符

---

### 请求示例

```json
{
  "lesson_id": "550e8400-e29b-41d4-a716-446655440000",
  "resource_id": "660e8400-e29b-41d4-a716-446655440001"
}
```

---

### 响应结果

**成功状态码**：200

**返回数据结构**：

```json
{
  "code": 0,
  "message": "提示信息",
  "data": {
    "started_at": "2024-01-15T10:30:00Z"
  }
}
```

---

### 字段说明

**响应通用字段**：

- **code**：错误码，0表示成功，其他值为具体错误码
- **message**：提示信息
- **data**：返回数据对象

**data 返回数据**：

- **started_at**：开始时间（时间字符串）
  - 说明：记录的学习开始时间

---

### 使用示例

**请求示例**：

```
POST http://10.1.2.237:17890/api/v1/learning-record/start
Content-Type: application/json

{
  "lesson_id": "550e8400-e29b-41d4-a716-446655440000",
  "resource_id": "660e8400-e29b-41d4-a716-446655440001"
}
```

**响应示例**：

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "started_at": "2024-01-20T14:30:00Z"
  }
}
```

---

### 安全认证

- 当前接口无需认证

---

### 注意事项

1. `lesson_id` 和 `resource_id` 均为必填参数，必须使用标准的 UUID 格式
2. 调用此接口会创建或更新学习记录，记录用户开始学习的时刻
3. 如果用户之前已有该课时的学习记录，可能会重置学习状态或继续之前的学习进度（具体逻辑取决于后端实现）
4. 返回的 `started_at` 为服务器记录的正式学习开始时间
5. 建议在学习页面加载或用户点击"开始学习"按钮时调用此接口
6. 时间字段使用 `gtime.Time` 格式（Go 语言时间库）

---
以下是整理好的 Markdown 格式：

---

## 心跳上报

### 接口信息

- **接口名称**：心跳上报
- **请求方式**：POST
- **请求路径**：`/api/v1/learning-record/heartbeat`
- **接口分类**：学习记录模块
- **环境地址**：`http://10.1.2.237:17890`（测试环境）
- **状态**：已发布

---

### 请求参数

**请求体参数**：

**lesson_id** - 课时ID（必填）
- 类型：string
- 格式：UUID 格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：当前学习的课时唯一标识符

**resource_id** - 资源ID（必填）
- 类型：string
- 格式：UUID 格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：当前学习的资源唯一标识符

**current_position** - 当前学习位置（可选）
- 类型：integer
- 最小值：0
- 单位：秒
- 说明：用户当前观看到的视频位置或学习进度

---

### 请求示例

```json
{
  "lesson_id": "550e8400-e29b-41d4-a716-446655440000",
  "resource_id": "660e8400-e29b-41d4-a716-446655440001",
  "current_position": 120
}
```

---

### 响应结果

**成功状态码**：200

**返回数据结构**：

```json
{
  "code": 0,
  "message": "提示信息",
  "data": {
    "heartbeat_at": "2024-01-15T10:35:00Z",
    "current_position": 120,
    "max_position": 300
  }
}
```

---

### 字段说明

**响应通用字段**：

- **code**：错误码，0表示成功，其他值为具体错误码
- **message**：提示信息
- **data**：返回数据对象

**data 返回数据**：

- **heartbeat_at**：心跳时间（时间字符串）
  - 说明：服务器记录的心跳上报时间
- **current_position**：当前学习位置（整数）
  - 单位：秒
  - 说明：用户当前的学习进度位置
- **max_position**：最大学习位置（整数）
  - 单位：秒
  - 说明：用户历史观看到的最大进度位置

---

### 使用示例

**请求示例**：

```
POST http://10.1.2.237:17890/api/v1/learning-record/heartbeat
Content-Type: application/json

{
  "lesson_id": "550e8400-e29b-41d4-a716-446655440000",
  "resource_id": "660e8400-e29b-41d4-a716-446655440001",
  "current_position": 180
}
```

**响应示例**：

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "heartbeat_at": "2024-01-20T14:35:30Z",
    "current_position": 180,
    "max_position": 300
  }
}
```

---

### 安全认证

- 当前接口无需认证

---

### 注意事项

1. `lesson_id` 和 `resource_id` 均为必填参数，必须使用标准的 UUID 格式
2. `current_position` 为可选参数，但建议上报以准确记录学习进度
3. 心跳上报用于：
   - 保持学习会话活跃状态
   - 记录用户当前学习位置
   - 更新最大学习进度（防止用户跳过后无法回看）
   - 统计实际学习时长
4. 建议心跳频率：每30秒至5分钟上报一次，具体频率根据业务需求调整
5. 如果 `current_position` 大于历史 `max_position`，系统会自动更新 `max_position`
6. 长时间未收到心跳可能被视为学习中断，影响学习时长统计
7. 时间字段使用 `gtime.Time` 格式（Go 语言时间库）

---
以下是整理好的 Markdown 格式：

---

## 完成学习

### 接口信息

- **接口名称**：完成学习
- **请求方式**：POST
- **请求路径**：`/api/v1/learning-record/complete`
- **接口分类**：学习记录模块
- **环境地址**：`http://10.1.2.237:17890`（测试环境）
- **状态**：已发布

---

### 请求参数

**请求体参数**：

**lesson_id** - 课时ID（必填）
- 类型：string
- 格式：UUID 格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：完成的课时唯一标识符

**resource_id** - 资源ID（必填）
- 类型：string
- 格式：UUID 格式，正则表达式 `^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$`
- 说明：完成的资源唯一标识符

**current_position** - 当前学习位置（可选）
- 类型：integer
- 最小值：0
- 单位：秒
- 说明：用户完成时的学习进度位置

---

### 请求示例

```json
{
  "lesson_id": "550e8400-e29b-41d4-a716-446655440000",
  "resource_id": "660e8400-e29b-41d4-a716-446655440001",
  "current_position": 1800
}
```

---

### 响应结果

**成功状态码**：200

**返回数据结构**：

```json
{
  "code": 0,
  "message": "提示信息",
  "data": {
    "completed_at": "2024-01-15T11:00:00Z",
    "current_position": 1800,
    "max_position": 1800
  }
}
```

---

### 字段说明

**响应通用字段**：

- **code**：错误码，0表示成功，其他值为具体错误码
- **message**：提示信息
- **data**：返回数据对象

**data 返回数据**：

- **completed_at**：完成时间（时间字符串）
  - 说明：服务器记录的学习完成时间
- **current_position**：当前学习位置（整数）
  - 单位：秒
  - 说明：完成时的学习进度位置
- **max_position**：最大学习位置（整数）
  - 单位：秒
  - 说明：用户历史观看到的最大进度位置

---

### 使用示例

**请求示例**：

```
POST http://10.1.2.237:17890/api/v1/learning-record/complete
Content-Type: application/json

{
  "lesson_id": "550e8400-e29b-41d4-a716-446655440000",
  "resource_id": "660e8400-e29b-41d4-a716-446655440001",
  "current_position": 1800
}
```

**响应示例**：

```json
{
  "code": 0,
  "message": "success",
  "data": {
    "completed_at": "2024-01-20T15:00:00Z",
    "current_position": 1800,
    "max_position": 1800
  }
}
```

---

### 安全认证

- 当前接口无需认证

---

### 注意事项

1. `lesson_id` 和 `resource_id` 均为必填参数，必须使用标准的 UUID 格式
2. `current_position` 为可选参数，建议上报最终学习位置
3. 调用此接口表示用户已完成当前课时的学习，系统会：
   - 记录完成时间 `completed_at`
   - 更新最终学习进度
   - 标记该课时学习状态为已完成
4. 建议在以下场景调用：
   - 视频播放完毕
   - 用户点击"完成学习"按钮
   - 达到设定的学习完成标准（如观看时长达到要求比例）
5. 一旦标记为完成，再次调用可能无效或更新完成时间（取决于后端实现）
6. 完成学习后通常不再接收心跳上报，或心跳仅用于统计不更新进度
7. 时间字段使用 `gtime.Time` 格式（Go 语言时间库）

---