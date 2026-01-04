# 后端文档

# 后端文档

## 用户和组织

- 组织就是使用该培训平台的企业，用户就是各个企业下的企业用户
- 添加用户和添加组织先不用管，后续会单独放到鉴权中心
- 用户和组织的接口后续还会调整
- 鉴权使用的是oauth2，前端可以先看下相关资料了解认证流程

---

## 课程模块

课程模块是安全培训平台的核心功能，采用**课程 → 章节 → 课时 → 资源**的四级层次结构，支持灵活的内容组织和分类管理。

### 数据模型

```
分类 (Category)
    └── 课程 (Course) [多对多]
            └── 章节 (Chapter) [一对多]
                    └── 课时 (Lesson) [一对多]
                            └── 资源 (Resource) [一对多]
```

### 实际示例

以企业网络安全培训为例，完整的课程结构如下：

```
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

**分类字段**:

- `name`: 分类名称（必填，最大100字符）
- `order`: 排序顺序

#### 2. 课程管理 (Course)

课程是培训内容的顶层容器，包含基本信息和分类关联。

| 接口             | 方法   | 说明                               |
| ---------------- | ------ | ---------------------------------- |
| `/course`      | POST   | 创建课程                           |
| `/course/{id}` | GET    | 获取课程详情                       |
| `/course`      | GET    | 获取课程列表（分页，可按分类筛选） |
| `/course/{id}` | PATCH  | 更新课程                           |
| `/course/{id}` | DELETE | 删除课程                           |

**课程字段**:

- `title`: 课程标题（必填，最大255字符）
- `description`: 课程描述（最大1000字符）
- `cover_image`: 封面图片URL
- `category_ids`: 关联的分类ID列表

#### 3. 章节管理 (Chapter)

章节是课程的组成部分，用于组织课时内容。

| 接口              | 方法   | 说明                               |
| ----------------- | ------ | ---------------------------------- |
| `/chapter`      | POST   | 创建章节                           |
| `/chapter/{id}` | GET    | 获取章节详情                       |
| `/chapter`      | GET    | 获取章节列表（分页，可按课程筛选） |
| `/chapter/{id}` | PATCH  | 更新章节                           |
| `/chapter/{id}` | DELETE | 删除章节                           |

**章节字段**:

- `course_id`: 所属课程ID（必填）
- `title`: 章节标题（必填，最大255字符）
- `description`: 章节描述（最大1000字符）
- `order`: 排序顺序

#### 4. 课时管理 (Lesson)

课时是章节下的具体学习单元。

| 接口             | 方法   | 说明                               |
| ---------------- | ------ | ---------------------------------- |
| `/lesson`      | POST   | 创建课时                           |
| `/lesson/{id}` | GET    | 获取课时详情                       |
| `/lesson`      | GET    | 获取课时列表（分页，可按章节筛选） |
| `/lesson/{id}` | PATCH  | 更新课时                           |
| `/lesson/{id}` | DELETE | 删除课时                           |

**课时字段**:

- `chapter_id`: 所属章节ID（必填）
- `title`: 课时标题（必填，最大255字符）
- `description`: 课时描述（最大1000字符）
- `order`: 排序顺序

#### 5. 资源管理 (Resource)

资源是课时下的学习素材，目前支持视频类型，使用阿里云VOD存储。

| 接口               | 方法   | 说明                               |
| ------------------ | ------ | ---------------------------------- |
| `/resource`      | POST   | 创建资源（返回上传凭证）           |
| `/resource/{id}` | GET    | 获取资源详情                       |
| `/resource`      | GET    | 获取资源列表（分页，可按课时筛选） |
| `/resource/{id}` | PATCH  | 更新资源                           |
| `/resource/{id}` | DELETE | 删除资源                           |

**资源字段**:

- `title`: 资源标题（必填，最大255字符）
- `description`: 资源描述
- `lesson_id`: 所属课时ID（必填）
- `type`: 资源类型（1=视频）
- `source`: 资源来源（vod=阿里云VOD）

**创建资源返回**:

- `source_id`: 阿里云VOD的VideoId
- `upload_address`: 上传地址
- `upload_auth`: 上传凭证

**资源状态** (`source_status`):

- `Uploading`: 上传中
- `UploadFail`: 上传失败
- `UploadSucc`: 上传完成
- `Transcoding`: 转码中
- `TranscodeFail`: 转码失败
- `Normal`: 正常可用
- `Blocked`: 被屏蔽

### 课程管理流程

```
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
```

---

## 考试模块

考试模块提供完整的在线考试功能，支持题库管理、试卷组装、在线答题和自动评分。

### 数据模型

```
题目 (Question) ──┬── 考试题目关联 (ExamQuestion) ──── 考试 (Exam)
                  │                                        │
                  │                                        ↓
                  └─────────── 考试答案 (ExamAnswer) ←── 考试记录 (ExamRecord)
```

### 实际示例

以「钓鱼邮件防范」章节的考试为例：

**1. 题库中的题目示例**

```json
// 单选题
{
  "type": 1,
  "content": "收到一封来自 'IT-Support@g00gle.com' 的邮件，要求您点击链接重置密码，您应该怎么做？",
  "options": [
    { "label": "A", "value": "立即点击链接重置密码" },
    { "label": "B", "value": "回复邮件询问详情" },
    { "label": "C", "value": "不点击链接，向IT部门核实" },
    { "label": "D", "value": "转发给同事帮忙判断" }
  ],
  "correct_answer": "C",
  "explanation": "发件人域名 'g00gle.com' 使用数字0伪装字母o，是典型的钓鱼邮件特征。应直接联系IT部门核实，切勿点击可疑链接。"
}

// 多选题
{
  "type": 2,
  "content": "以下哪些是钓鱼邮件的常见特征？（多选）",
  "options": [
    { "label": "A", "value": "发件人地址与官方域名不符" },
    { "label": "B", "value": "邮件内容包含紧急威胁性语言" },
    { "label": "C", "value": "要求提供密码或银行信息" },
    { "label": "D", "value": "邮件来自公司内部同事" }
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

**2. 考试配置示例**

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

**3. 用户考试流程**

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

题目是考试的基础元素，支持多种题型。

| 接口               | 方法   | 说明                               |
| ------------------ | ------ | ---------------------------------- |
| `/question`      | POST   | 创建题目                           |
| `/question/{id}` | GET    | 获取题目详情                       |
| `/question`      | GET    | 获取题目列表（分页，可按类型筛选） |
| `/question/{id}` | PATCH  | 更新题目                           |
| `/question/{id}` | DELETE | 删除题目                           |

**题目类型** (`type`):

- `1`: 单选题
- `2`: 多选题
- `3`: 判断题

**题目字段**:

- `type`: 题目类型（必填）
- `content`: 题目内容（必填，最大1000字符）
- `options`: 选项列表（包含label和value）
- `correct_answer`: 正确答案（JSON格式）
- `explanation`: 答案解析

#### 2. 考试管理 (Exam)

考试定义了考试的基本配置和规则。

| 接口           | 方法   | 说明                 |
| -------------- | ------ | -------------------- |
| `/exam`      | POST   | 创建考试             |
| `/exam/{id}` | GET    | 获取考试详情         |
| `/exam`      | GET    | 获取考试列表（分页） |
| `/exam/{id}` | PATCH  | 更新考试             |
| `/exam/{id}` | DELETE | 删除考试             |

**考试字段**:

- `title`: 考试标题（必填，最大255字符）
- `description`: 考试描述
- `total_score`: 总分（默认100）
- `pass_score`: 及格分数（默认60）
- `duration_minutes`: 考试时长/分钟（默认60）
- `max_attempts`: 最大尝试次数（默认1）
- `is_question_random`: 是否随机题目顺序
- `is_option_random`: 是否随机选项顺序
- `related_type`: 关联类型（course/chapter/lesson）
- `related_id`: 关联ID

**关联类型说明**:
考试可以关联到课程的不同层级：

- `course`: 关联到整个课程
- `chapter`: 关联到某个章节
- `lesson`: 关联到某个课时

#### 3. 考试题目关联 (ExamQuestion)

管理考试与题目的关联关系，包括分值和顺序设置。

| 接口                     | 方法   | 说明                      |
| ------------------------ | ------ | ------------------------- |
| `/exam-question`       | POST   | 添加考试题目              |
| `/exam-question/batch` | POST   | 批量添加考试题目          |
| `/exam-question`       | GET    | 获取考试题目列表          |
| `/exam-question/{id}`  | PATCH  | 更新考试题目（分值/顺序） |
| `/exam-question/{id}`  | DELETE | 移除考试题目              |

**关联字段**:

- `exam_id`: 考试ID（必填）
- `question_id`: 题目ID（必填）
- `points`: 题目分值（默认0）
- `order`: 排序顺序（默认0）

#### 4. 考试记录 (ExamRecord)

记录用户的考试过程和结果。

| 接口                         | 方法 | 说明                     |
| ---------------------------- | ---- | ------------------------ |
| `/exam-record/start`       | POST | 开始考试                 |
| `/exam-record/{id}/submit` | POST | 提交考试                 |
| `/exam-record/{id}`        | GET  | 获取考试记录详情         |
| `/exam-record`             | GET  | 获取考试记录列表（管理） |
| `/exam-record/my`          | GET  | 获取我的考试记录         |

**考试记录状态** (`status`):

- `0`: 进行中
- `1`: 已提交
- `2`: 已批阅

**开始考试返回**:

- `id`: 考试记录ID
- `paper_snapshot`: 试卷快照（包含题目信息，不含正确答案）
- `started_at`: 开始时间
- `duration_minutes`: 考试时长

**提交考试返回**:

- `score`: 得分
- `total_score`: 总分
- `is_passed`: 是否通过
- `submitted_at`: 提交时间

#### 5. 考试答案 (ExamAnswer)

存储用户的答题详情，用于查看和分析。

| 接口                  | 方法 | 说明                         |
| --------------------- | ---- | ---------------------------- |
| `/exam-answer`      | GET  | 获取考试答案列表（按记录ID） |
| `/exam-answer/{id}` | GET  | 获取答案详情                 |

**答案字段**:

- `record_id`: 考试记录ID
- `question_id`: 题目ID
- `answer`: 用户答案
- `is_correct`: 是否正确
- `score`: 得分

### 考试完整流程

```
【管理员操作】

1. 创建题库
   └── POST /question (创建多个题目)

2. 创建考试
   └── POST /exam (设置考试规则)

3. 组装试卷
   ├── POST /exam-question (逐个添加)
   └── POST /exam-question/batch (批量添加)

4. 设置分值
   └── PATCH /exam-question/{id} (调整每题分值)

---

【用户操作】

1. 开始考试
   ├── POST /exam-record/start
   └── 返回试卷快照（题目内容、选项，不含答案）

2. 答题
   └── 前端本地记录答案

3. 提交考试
   ├── POST /exam-record/{id}/submit (提交所有答案)
   └── 系统自动评分，返回成绩

4. 查看结果
   ├── GET /exam-record/{id} (查看考试记录详情)
   └── GET /exam-answer?record_id=xxx (查看答题详情)

---

【管理员查看】

1. 查看所有考试记录
   └── GET /exam-record (可按考试/用户/状态筛选)

2. 查看具体答题情况
   └── GET /exam-answer?record_id=xxx
```

### 考试评分逻辑

1. 用户提交答案后，系统自动对比每道题的用户答案与正确答案
2. 答对得该题满分，答错得0分
3. 累计所有题目得分作为总分
4. 与及格分数对比判断是否通过
5. 更新考试记录状态为"已提交"
