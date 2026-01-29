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
