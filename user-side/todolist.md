# 安全培训系统前端开发 TodoList

## 项目说明
在后端未完全实现的情况下，使用模拟数据和 localStorage 实现前端功能演示，为后续后端对接预留接口位置。

**当前状态**：后端接口文档已提供，开始进行后端接口对接工作。

**后端接口文档**：参考 `back.md` 文件，包含课程模块和考试模块的完整接口说明。

## 代码规范
- 所有代码在 `src` 目录下
- `assets`: 静态文件（图片等）
- `pages`: 页面，每个功能单独建文件夹，文件命名为 `index.jsx` 和 `index.less`
- `services`: 接口，`api.js` 是基础工具，其他按功能分类建文件
- `styles`: 全局样式（less）
- `utils`: 工具类
- 导入顺序：第三方库 → 空行 → 本地文件
- 删除所有未使用的导入和变量
- 标签开始和闭合对齐，层次清晰
- 变量和 state 放在组件最上面

---

## 第四阶段：后端接口对接

### 📋 对接准备工作

#### 1. API 服务文件创建 (`src/services/`)
- [ ] 创建 `course.js` - 课程相关接口
  - [ ] 分类接口（Category）
    - [ ] `getCategoryList(params)` - GET `/category` 获取分类列表
    - [ ] `getCategoryDetail(id)` - GET `/category/{id}` 获取分类详情
  - [ ] 课程接口（Course）
    - [ ] `getCourseList(params)` - GET `/course` 获取课程列表（支持分类筛选）
    - [ ] `getCourseDetail(id)` - GET `/course/{id}` 获取课程详情
  - [ ] 章节接口（Chapter）
    - [ ] `getChapterList(params)` - GET `/chapter` 获取章节列表（按课程筛选）
    - [ ] `getChapterDetail(id)` - GET `/chapter/{id}` 获取章节详情
  - [ ] 课时接口（Lesson）
    - [ ] `getLessonList(params)` - GET `/lesson` 获取课时列表（按章节筛选）
    - [ ] `getLessonDetail(id)` - GET `/lesson/{id}` 获取课时详情
  - [ ] 资源接口（Resource）
    - [ ] `getResourceList(params)` - GET `/resource` 获取资源列表（按课时筛选）
    - [ ] `getResourceDetail(id)` - GET `/resource/{id}` 获取资源详情（包含播放地址）
- [ ] 创建 `exam.js` - 考试相关接口
  - [ ] 考试接口（Exam）
    - [ ] `getExamList(params)` - GET `/exam` 获取考试列表
    - [ ] `getExamDetail(id)` - GET `/exam/{id}` 获取考试详情
    - [ ] `getExamByRelated(relatedType, relatedId)` - 根据关联类型和ID获取考试
  - [ ] 考试记录接口（ExamRecord）
    - [ ] `startExam(examId)` - POST `/exam-record/start` 开始考试
    - [ ] `submitExam(recordId, answers)` - POST `/exam-record/{id}/submit` 提交考试
    - [ ] `getExamRecord(id)` - GET `/exam-record/{id}` 获取考试记录详情
    - [ ] `getMyExamRecords(params)` - GET `/exam-record/my` 获取我的考试记录
  - [ ] 考试答案接口（ExamAnswer）
    - [ ] `getExamAnswers(recordId)` - GET `/exam-answer?record_id={recordId}` 获取答题详情

#### 2. 数据格式转换工具 (`src/utils/`)
- [ ] 创建 `dataTransform.js` - 数据格式转换工具
  - [ ] `transformCourseData(apiData)` - 将后端课程数据转换为前端格式
  - [ ] `transformResourceData(apiData)` - 将后端资源数据转换为视频播放器格式
  - [ ] `transformExamData(apiData)` - 将后端考试数据转换为前端格式
  - [ ] `transformQuestionData(apiData)` - 将后端题目数据转换为前端格式（处理选项格式）
  - [ ] `transformExamRecordData(apiData)` - 将后端考试记录数据转换为前端格式

#### 3. API 统一处理机制 (`src/services/api.js` 和 `src/utils/request.js`)
- [x] **API 路径前缀统一**
  - [x] 支持环境变量配置 `VITE_API_BASE_URL`、`VITE_API_PREFIX`、`VITE_API_VERSION`
  - [x] 默认路径格式：`/api/v1`（可根据后端实际情况调整）
- [x] **OAuth 2.0 认证统一处理**
  - [x] 自动从 localStorage 读取 `auth_token`
  - [x] 自动在请求头添加 `Authorization: Bearer {token}`
  - [x] 401 错误自动清除 token 并跳转登录页
- [x] **路径参数统一处理**
  - [x] 支持路径参数替换（如 `/user/{name}` → `/user/john`）
  - [x] 使用 `pathParams` 配置传递路径参数
- [x] **错误处理统一**
  - [x] HTTP 状态码错误处理（401、403、404、500、502、503）
  - [x] 业务逻辑错误码处理（如果后端返回 `{ code, message, data }`）
  - [x] 网络错误和超时错误处理
  - [x] 统一错误提示（使用 antd message）
- [x] **响应数据统一处理**
  - [x] 自动解析 JSON 响应
  - [x] 支持后端数据包装格式（如果后端返回 `{ data: ... }`，自动解包）
- [ ] 添加请求重试机制（可选）
- [ ] 添加请求取消机制（避免重复请求）

**接口调用示例**（参考 `src/services/user.js`）：
```javascript
// 1. 基础 GET 请求（带查询参数）
api.get('/user', {
  params: { page: 1, page_size: 10 }
});

// 2. 路径参数请求
api.get('/user/{name}', {
  pathParams: { name: 'john' }
});

// 3. POST 请求
api.post('/user', { name: 'john', email: 'john@example.com' });

// 4. PATCH 请求（带路径参数）
api.patch('/user/{name}', { email: 'new@example.com' }, {
  pathParams: { name: 'john' }
});

// 5. DELETE 请求（带路径参数）
api.delete('/user/{name}', {
  pathParams: { name: 'john' }
});
```

### 📋 课程模块对接

#### 4. 首页对接 (`src/pages/Home/index.jsx`)
- [ ] 替换模拟数据为 API 调用
  - [ ] 调用 `getCategoryList()` 获取分类列表
  - [ ] 调用 `getCourseList({ category_id: xxx })` 获取每个分类下的课程
  - [ ] 处理数据格式转换（后端返回的是课程，需要按分类分组）
  - [ ] 处理加载状态（使用 antd Spin）
  - [ ] 处理错误状态（显示错误提示）
- [ ] 优化数据结构
  - [ ] 后端返回：分类列表 + 课程列表（带分类ID）
  - [ ] 前端需要：按分类分组的课程列表
  - [ ] 实现数据分组逻辑
- [ ] 保留观看进度功能
  - [ ] 从后端获取学习进度（如果有接口）
  - [ ] 或继续使用 localStorage 作为临时方案
- [ ] 更新路由跳转
  - [ ] 将视频ID改为课程ID（`/player/:courseId`）
  - [ ] 或保持当前路由，但传递课程ID

#### 5. 课程学习页面对接 (`src/pages/VideoPlayer/index.jsx`)
- [ ] 课程信息获取
  - [ ] 调用 `getCourseDetail(courseId)` 获取课程详情
  - [ ] 调用 `getChapterList({ course_id: courseId })` 获取章节列表
  - [ ] 处理课程数据结构（章节 → 课时 → 资源）
- [ ] 视频列表重构
  - [ ] 遍历章节 → 课时 → 资源，构建完整的视频列表
  - [ ] 显示章节和课时层级结构
  - [ ] 支持点击资源播放视频
- [ ] 视频播放对接
  - [ ] 调用 `getResourceDetail(resourceId)` 获取资源详情
  - [ ] 处理资源状态（Uploading、Transcoding、Normal等）
  - [ ] 获取视频播放地址（阿里云VOD）
  - [ ] 处理视频播放凭证（如果需要）
- [ ] 学习进度对接
  - [ ] 从后端获取观看进度（如果有接口）
  - [ ] 上报观看进度到后端（如果有接口）
  - [ ] 或继续使用 localStorage 作为临时方案
- [ ] 考试信息对接
  - [ ] 调用 `getExamByRelated('course', courseId)` 获取课程关联的考试
  - [ ] 根据考试是否存在，控制"考试"菜单项的显示

#### 6. 数据模型适配
- [ ] 理解后端数据结构
  - [ ] 分类（Category）→ 课程（Course）多对多关系
  - [ ] 课程（Course）→ 章节（Chapter）一对多
  - [ ] 章节（Chapter）→ 课时（Lesson）一对多
  - [ ] 课时（Lesson）→ 资源（Resource）一对多
- [ ] 适配前端数据结构
  - [ ] 首页：需要按分类展示课程
  - [ ] 课程页：需要展示章节 → 课时 → 资源的层级结构
  - [ ] 视频播放：需要从资源中获取播放地址

### 📋 考试模块对接

#### 7. 考试信息页面对接 (`src/pages/Exam/index.jsx`)
- [ ] 替换模拟数据为 API 调用
  - [ ] 调用 `getExamByRelated('course', courseId)` 获取考试信息
  - [ ] 处理考试数据格式转换
  - [ ] 处理加载状态和错误状态
- [ ] 考试记录查询
  - [ ] 调用 `getMyExamRecords({ exam_id: examId })` 获取历史考试记录
  - [ ] 显示历史最高分
  - [ ] 显示考试次数和剩余次数（max_attempts）
- [ ] 考试状态判断
  - [ ] 检查是否已超过最大尝试次数
  - [ ] 检查考试截止时间（如果有）
  - [ ] 根据状态控制"进入考试"按钮

#### 8. 考试答题页面对接 (`src/pages/ExamTaking/index.jsx`)
- [ ] 开始考试对接
  - [ ] 调用 `startExam(examId)` 开始考试
  - [ ] 处理返回的试卷快照（paper_snapshot）
  - [ ] 保存考试记录ID（recordId）
  - [ ] 处理题目和选项的随机排序（后端已处理，前端无需再排序）
- [ ] 答题过程
  - [ ] 本地保存答案（提交前）
  - [ ] 处理倒计时（使用后端返回的 duration_minutes）
  - [ ] 处理切屏检测（前端逻辑保持不变）
- [ ] 提交考试对接
  - [ ] 调用 `submitExam(recordId, answers)` 提交答案
  - [ ] 处理返回的考试结果（score、total_score、is_passed）
  - [ ] 显示考试结果
- [ ] 查看答题详情
  - [ ] 调用 `getExamAnswers(recordId)` 获取答题详情
  - [ ] 显示每题的对错和得分
  - [ ] 显示正确答案和解析（如果有）
- [ ] 数据格式转换
  - [ ] 后端题目类型：1=单选题，2=多选题，3=判断题
  - [ ] 前端题目类型：'single'、'multiple'、'truefalse'
  - [ ] 实现类型转换函数
  - [ ] 后端选项格式：`[{ label: 'A', value: '...' }]`
  - [ ] 前端选项格式：`[{ id: 'A', text: '...' }]`
  - [ ] 实现选项格式转换函数

### 📋 错误处理和用户体验

#### 9. 统一错误处理
- [ ] 创建错误处理工具 (`src/utils/errorHandler.js`)
  - [ ] 统一错误消息提示
  - [ ] 处理不同错误码的提示文案
  - [ ] 记录错误日志（开发环境）
- [ ] 各页面添加错误处理
  - [ ] 首页：分类/课程加载失败提示
  - [ ] 课程页：课程信息加载失败提示
  - [ ] 视频播放：资源加载失败提示
  - [ ] 考试页：考试信息加载失败提示
  - [ ] 考试答题：开始考试/提交失败提示

#### 10. 加载状态优化
- [ ] 各页面添加 Loading 状态
  - [ ] 首页：分类和课程加载中
  - [ ] 课程页：课程信息、章节、资源加载中
  - [ ] 考试页：考试信息加载中
  - [ ] 考试答题：开始考试加载中
- [ ] 使用 antd Spin 组件
- [ ] 骨架屏优化（可选）

#### 11. 数据缓存策略
- [ ] 实现简单的数据缓存
  - [ ] 分类列表缓存（较少变化）
  - [ ] 课程详情缓存（按需刷新）
  - [ ] 考试信息缓存（按需刷新）
- [ ] 避免重复请求
  - [ ] 使用 React Query 或 SWR（可选）
  - [ ] 或使用简单的内存缓存

### 📋 接口对接注意事项

1. **数据格式差异**
   - 后端返回的数据格式可能与前端模拟数据不同
   - 需要仔细对比并实现数据转换函数
   - 特别注意：题目类型、选项格式、资源播放地址格式

2. **接口参数**
   - 分页参数：`page`、`page_size` 或 `limit`、`offset`
   - 筛选参数：`category_id`、`course_id`、`chapter_id`、`lesson_id`
   - 排序参数：`order`、`order_by`

3. **认证和授权**
   - 所有接口需要携带 token（已在 api.js 中配置）
   - 注意 token 过期处理（401 错误）
   - 注意权限不足处理（403 错误）

4. **资源播放**
   - 资源使用阿里云VOD存储
   - 需要获取播放地址或播放凭证
   - 注意资源状态（Normal 状态才能播放）

5. **考试流程**
   - 必须先调用 `startExam` 获取试卷快照
   - 试卷快照中不包含正确答案
   - 提交后才会返回正确答案和解析

6. **向后兼容**
   - 对接过程中保留 localStorage 作为降级方案
   - 如果接口失败，可以回退到模拟数据
   - 逐步替换，不要一次性全部替换

---

## 第一阶段：基础功能完善

### ✅ 已完成
- [x] 项目基础架构搭建
- [x] 登录页面 UI（暂不实现登录逻辑）
- [x] 首页基础 UI
- [x] 视频播放页基础 UI
- [x] 视频播放器集成（Aliplayer）
- [x] 禁用进度条拖拽功能

### 📋 待完成

#### 1. 完善首页功能 (`src/pages/Home/index.jsx`)
- [x] 添加 `useState` 管理分类数据和用户信息
- [x] 添加 `useEffect` 从 localStorage 读取用户信息（模拟数据）
- [x] 使用模拟数据展示视频分类和列表
  - [x] 创建模拟数据结构（分类、视频列表）
  - [x] 动态渲染视频卡片
- [x] 添加视频卡片点击事件，跳转到播放页并传递视频ID
- [x] 从 localStorage 读取观看进度并显示
- [x] 实现"全部"链接功能（暂时跳转到首页，后续可扩展为分类列表页）
- [x] 删除未使用的导入（如 `Link`，如果不需要的话）
- [x] 优化代码结构，遵循开发规范

#### 2. 重新规划视频播放页为课程学习页面 (`src/pages/VideoPlayer/index.jsx`)
- [x] 页面布局重构：
  - [x] 左侧：课程导航栏（固定宽度240px，类似侧边栏）
    - [x] 返回首页按钮（顶部）
    - [x] 课程标题（顶部）
    - [x] 导航菜单项（使用 antd Menu）：
      - [x] 📋 课件（默认选中，显示视频列表和播放器）
      - [x] 📝 考试（显示考试页面内容占位）
      - [x] 📊 学习记录（显示学习进度统计占位）
  - [x] 右侧：主内容区域（flex: 1，可滚动）
    - [x] 面包屑导航（显示当前位置）
    - [x] 根据导航项显示不同内容：
      - [x] 课件：视频播放器 + 视频列表
      - [x] 考试：考试页面内容占位（待后续实现）
      - [x] 学习记录：学习进度统计占位（待后续实现）
- [x] 添加 `useParams` 从路由获取视频ID（作为课程ID或第一个视频ID）
- [x] 添加 `useState` 管理以下状态：
  - [x] 当前课程信息
  - [x] 当前选中的导航项（默认'courseware'）
  - [x] 课程下的视频列表
  - [x] 当前播放的视频信息
  - [x] 观看进度
- [x] 实现课程视频列表功能：
  - [x] 在右侧内容区显示视频列表
  - [x] 显示每个视频的标题、时长、观看进度
  - [x] 当前播放的视频高亮显示
  - [x] 点击视频切换播放（更新播放器源）
- [x] 实现视频播放功能：
  - [x] 断点续看功能（从上次位置继续）
  - [x] 进度上报功能（每5秒保存到 localStorage）
  - [x] 播放完成处理（更新进度为100%）
- [x] 内容切换功能：
  - [x] 点击导航项，切换显示不同内容
  - [x] 使用状态控制内容切换，保持在同一页面

#### 3. 创建考试页面 (`src/pages/Exam/index.jsx`)
- [x] 创建 `index.jsx` 文件
  - [x] 通过 props 接收课程ID（courseId）
  - [x] 添加 `useState` 管理状态：
    - [x] 考试数据
    - [x] 用户答案（对象格式：`{ questionId: answer }`）
    - [x] 是否已提交
    - [x] 考试结果（分数、历史最高分）
  - [x] 支持三种题型：
    - [x] 单选题 (`single`) - 使用 Radio.Group
    - [x] 多选题 (`multiple`) - 使用 Checkbox.Group
    - [x] 判断题 (`truefalse`) - 使用 Radio.Group（正确/错误）
  - [x] 题目和选项随机排序：
    - [x] 每次进入页面时重新随机排序题目（使用 `useEffect`）
    - [x] 每个题目的选项也随机排序
  - [x] 答题状态管理：
    - [x] 使用 `useState` 管理答案
    - [x] 支持修改答案（提交前）
  - [x] 提交前验证：
    - [x] 检查所有题目是否已回答
    - [x] 未答完提示用户（使用 antd message）
  - [x] 实现提交功能：
    - [x] 计算分数（对比正确答案）
    - [x] 保存考试结果到 localStorage（格式：`exam_result_{courseId}`）
    - [x] 显示考试结果（总分、每题得分、正确答案）
  - [x] 支持重考功能：
    - [x] 从 localStorage 读取历史最高分
    - [x] 显示历史最高分
    - [x] 允许重新答题（重置答案和结果）
    - [x] 更新最高分（如果新分数更高）
- [x] 创建 `index.less` 样式文件
  - [x] 题目样式（标题、选项间距）
  - [x] 选项样式（单选、多选、判断题）
  - [x] 提交按钮样式
  - [x] 结果展示样式（分数、答题情况）
  - [x] 重考按钮样式

#### 4. 更新路由配置 (`src/App.jsx`)
- [x] 修改视频播放页路由为 `/player/:videoId` 支持动态参数
- [x] 方案选择：方案B - 添加独立考试页面路由
- [x] 创建独立的考试页面路由 `/exam/:courseId/taking`
- [x] 考试信息页面显示在课程学习页面中（不立即显示题目）
- [x] 点击"进入考试"按钮后跳转到独立考试答题页面

#### 5. 更新视频播放页样式 (`src/pages/VideoPlayer/index.less`)
- [ ] 重新设计布局样式：
  - [ ] 左侧导航栏样式（固定宽度，背景色区分）
  - [ ] 右侧主内容区域样式
  - [ ] 视频播放器样式（居中显示）
  - [ ] 视频列表样式
- [ ] 响应式适配（移动端优化）

---

## 第二阶段：功能增强

### 6. 中间验证功能（可选，防挂机）
- [ ] 在视频播放到某个进度点（如50%）时弹出验证
- [ ] 创建验证组件（可以是简单的点击验证或输入验证码）
- [ ] 验证通过后才能继续播放
- [ ] 验证失败则暂停播放
- [ ] 记录验证状态到 localStorage

### 7. 考试结果展示（在考试页面中实现）
- [x] 考试提交后显示结果：
  - [x] 总分
  - [ ] 每题得分情况
  - [ ] 正确答案展示
- [x] 支持重考功能：
  - [x] 显示历史最高分
  - [x] 允许重新答题
  - [x] 更新分数

### 8. 视频列表页（分类详情页）
- [ ] 创建 `src/pages/VideoList/index.jsx`
- [ ] 显示某个分类下的所有视频
- [ ] 支持视频排序显示
- [ ] 显示每个视频的观看进度
- [ ] 点击视频跳转到播放页

---

## 第三阶段：优化和适配

### 9. 响应式设计优化
- [ ] 首页响应式适配：
  - [ ] 移动端视频卡片布局调整
  - [ ] 头部导航适配
- [ ] 视频播放页响应式适配：
  - [ ] 播放器在不同屏幕尺寸下的显示
  - [ ] 移动端控制栏优化
- [ ] 考试页面响应式适配：
  - [ ] 移动端页面宽度和布局
  - [ ] 题目和选项在小屏幕上的显示
  - [ ] 课程学习页面响应式适配（左侧导航可折叠）

### 10. 用户体验优化
- [ ] 添加 Loading 状态：
  - [ ] 视频加载中
  - [ ] 数据获取中
- [ ] 添加错误处理：
  - [ ] 视频加载失败提示
  - [ ] 数据获取失败提示
- [ ] 优化交互反馈：
  - [ ] 按钮点击反馈
  - [ ] 操作成功/失败提示（使用 antd message）

### 11. 代码优化
- [ ] 提取公共逻辑到 utils：
  - [ ] localStorage 操作工具函数
  - [ ] 数据格式化工具函数
- [ ] 组件代码优化：
  - [ ] 删除所有 console.log
  - [ ] 代码注释完善
  - [ ] 遵循所有开发规范

---

## 数据存储方案（localStorage）

### 存储格式
- `user_info`: 用户信息 JSON 字符串
  ```json
  {
    "id": 1,
    "username": "user001",
    "name": "赵子龙"
  }
  ```

- `video_progress_{videoId}`: 视频观看进度 JSON 字符串
  ```json
  {
    "progress": 52,
    "currentTime": 1800,
    "updateTime": 1703123456789
  }
  ```

- `exam_result_{videoId}`: 考试结果 JSON 字符串（可选）
  ```json
  {
    "score": 80,
    "totalScore": 100,
    "answers": {...},
    "submitTime": 1703123456789
  }
  ```

---

## 模拟数据结构

### 视频分类和列表
```javascript
const mockCategories = [
  {
    id: 1,
    name: '安全意识培训',
    videos: [
      {
        id: 1,
        title: '01课 个人信息保护合规审计',
        cover: 'https://...',
        source: 'https://www.bugbank.cn/video/blockchain.mp4',
        duration: 3600,
        categoryId: 1
      }
    ]
  }
];
```

### 课程数据结构
```javascript
const mockCourse = {
  id: 1,
  title: '安全意识培训',
  videos: [
    {
      id: 1,
      title: '01课 个人信息保护合规审计',
      source: 'https://www.bugbank.cn/video/blockchain.mp4',
      duration: 3600,
      order: 1
    }
  ],
  hasExam: true
};
```

### 考试数据
```javascript
const mockExam = {
  id: 1,
  courseId: 1,
  title: '安全意识培训考试',
  totalScore: 100,
  questions: [
    {
      id: 1,
      type: 'single', // single, multiple, truefalse
      title: '个人信息保护的基本原则是什么？',
      options: [
        { id: 'A', text: '合法、正当、必要' },
        { id: 'B', text: '公开、透明' },
        { id: 'C', text: '最小化原则' },
        { id: 'D', text: '以上都是' }
      ],
      correctAnswer: 'D',
      score: 10
    }
  ]
};
```

---

## 注意事项

1. **后端接口对接**：参考第四阶段的对接计划，逐步替换模拟数据为真实 API 调用
2. **数据格式转换**：后端返回的数据格式可能与前端模拟数据不同，需要实现转换函数
3. **错误处理**：所有 API 调用都需要添加错误处理和用户提示
4. **加载状态**：所有异步操作都需要显示加载状态
5. **向后兼容**：对接过程中保留 localStorage 作为降级方案
6. **遵循开发规范**：严格按照代码规范编写代码
7. **组件复用**：考虑组件的可复用性
8. **性能优化**：注意避免不必要的重渲染

---

## 页面结构规划

### 课程学习页面结构（VideoPlayer）
```
┌─────────────────────────────────────────┐
│  左侧导航栏（固定）  │  右侧主内容区（可滚动）  │
├───────────────────┼─────────────────────┤
│  ← 返回首页        │  面包屑导航            │
│  课程标题          │  ┌─────────────────┐ │
│                   │  │                 │ │
│  📋 课件          │  │   视频播放器      │ │
│  📝 考试          │  │                 │ │
│  📊 学习记录      │  └─────────────────┘ │
│                   │  视频列表/考试内容    │
└───────────────────┴─────────────────────┘
```

### 路由规划
- `/player/:videoId` - 课程学习页面（默认显示课件/视频）
- `/player/:videoId/exam` - 考试页面（可选，或使用状态切换）

---

## 进度跟踪

- [x] 第一阶段：基础功能完善（已完成）
- [ ] 第二阶段：功能增强（部分完成）
- [ ] 第三阶段：优化和适配（待开始）
- [ ] 第四阶段：后端接口对接（进行中）

**当前阶段**：第四阶段 - 后端接口对接

**最后更新**：2025-12-22

---

## 接口对接优先级建议

### 高优先级（核心功能）
1. **课程列表和详情** - 首页和课程学习页面的基础
2. **资源播放** - 视频播放功能的核心
3. **考试开始和提交** - 考试功能的核心

### 中优先级（功能完善）
4. **章节和课时列表** - 完善课程结构展示
5. **考试记录查询** - 显示历史成绩
6. **答题详情查看** - 显示正确答案和解析

### 低优先级（优化功能）
7. **学习进度上报** - 如果有接口的话
8. **数据缓存优化** - 提升用户体验
9. **错误处理完善** - 提升稳定性

