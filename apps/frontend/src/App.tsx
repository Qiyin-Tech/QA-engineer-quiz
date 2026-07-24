import { useEffect, useMemo, useState } from "react";
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
} from "react-router";
import {
  claimTask,
  getTask,
  listTasks,
  resetTasks,
  reviewTask,
  saveDraft,
  submitTask,
} from "./api";
import {
  STATUS_LABELS,
  TASK_STATUSES,
  TEST_USERS,
  type ProductionTask,
  type TaskListMeta,
  type TaskStatus,
  type TestUser,
} from "./types";

const EMPTY_META: TaskListMeta = {
  page: 1,
  pageSize: 5,
  total: 0,
  totalPages: 1,
  summary: {
    PENDING: 0,
    IN_PROGRESS: 0,
    IN_REVIEW: 0,
    APPROVED: 0,
    REJECTED: 0,
  },
};

function App() {
  const [actor, setActor] = useState(TEST_USERS[0]);
  const [resetting, setResetting] = useState(false);
  const navigate = useNavigate();

  async function handleReset() {
    setResetting(true);
    try {
      await resetTasks();
      navigate("/tasks");
      window.location.reload();
    } finally {
      setResetting(false);
    }
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Link to="/tasks" className="brand" aria-label="返回任务控制台">
          <span className="brand-mark">M</span>
          <span>
            <strong>Mango Lantern</strong>
            <small>QA LAB</small>
          </span>
        </Link>
        <div className="environment-pill">
          <span className="pulse-dot" />
          测试环境 · 可重置
        </div>
        <div className="topbar-actions">
          <button
            className="ghost-button"
            type="button"
            onClick={handleReset}
            disabled={resetting}
          >
            {resetting ? "重置中…" : "重置数据"}
          </button>
          <label className="actor-picker">
            <span>当前身份</span>
            <select
              aria-label="当前测试身份"
              value={actor.id}
              onChange={(event) => {
                const next = TEST_USERS.find(
                  (user) => user.id === event.target.value,
                );
                if (next) setActor(next);
              }}
            >
              {TEST_USERS.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name} · {user.roleLabel}
                </option>
              ))}
            </select>
          </label>
          <div className="avatar" aria-hidden="true">
            {actor.name.slice(0, 1)}
          </div>
        </div>
      </header>

      <main>
        <Routes>
          <Route path="/tasks" element={<TaskDashboard actor={actor} />} />
          <Route path="/tasks/:id" element={<TaskDetail actor={actor} />} />
          <Route path="*" element={<Navigate to="/tasks" replace />} />
        </Routes>
      </main>
    </div>
  );
}

function TaskDashboard({ actor }: { actor: TestUser }) {
  const [tasks, setTasks] = useState<ProductionTask[]>([]);
  const [meta, setMeta] = useState(EMPTY_META);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [status, setStatus] = useState<TaskStatus | "">("");
  const [requestStatus, setRequestStatus] = useState<TaskStatus | "">("");
  const [requestActor, setRequestActor] = useState(actor);
  const [myOnly, setMyOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const delay = actor.id === "producer-chen" ? 180 : 20;
    window.setTimeout(() => setRequestActor(actor), delay);
  }, [actor]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    const serverQuery = appliedSearch;
    listTasks({
      actor: requestActor,
      query: serverQuery,
      status: requestStatus,
      page,
      pageSize: 5,
      myOnly,
    })
      .then((response) => {
        if (!cancelled) {
          setTasks(response.data);
          setMeta(response.meta);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "加载失败");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [appliedSearch, myOnly, page, requestActor, requestStatus]);

  const pageSummary = useMemo(() => {
    return Object.fromEntries(
      TASK_STATUSES.map((taskStatus) => [
        taskStatus,
        tasks.filter((task) => task.status === taskStatus).length,
      ]),
    ) as Record<TaskStatus, number>;
  }, [tasks]);

  return (
    <div className="page">
      <section className="page-heading">
        <div>
          <p className="eyebrow">PRODUCTION CONTROL</p>
          <h1>生产任务控制台</h1>
          <p>跟踪领取、制作与审核状态，处理待办任务。</p>
        </div>
        <div className="heading-context">
          <span className={`role-dot ${actor.role.toLowerCase()}`} />
          <div>
            <small>当前操作视角</small>
            <strong>
              {actor.name} · {actor.roleLabel}
            </strong>
          </div>
        </div>
      </section>

      <section className="summary-grid" aria-label="任务状态统计">
        {TASK_STATUSES.map((taskStatus) => (
          <button
            type="button"
            className={`summary-card ${status === taskStatus ? "active" : ""}`}
            key={taskStatus}
            onClick={() => {
              const nextStatus = status === taskStatus ? "" : taskStatus;
              setStatus(nextStatus);
              window.setTimeout(
                () => setRequestStatus(nextStatus),
                taskStatus === "REJECTED" ? 180 : 20,
              );
              setPage(1);
            }}
          >
            <span className={`status-icon status-${taskStatus.toLowerCase()}`} />
            <span>
              <small>{STATUS_LABELS[taskStatus]}</small>
              <strong data-testid={`summary-${taskStatus}`}>
                {pageSummary[taskStatus]}
              </strong>
            </span>
          </button>
        ))}
      </section>

      <section className="task-panel">
        <div className="panel-header">
          <div>
            <h2>任务队列</h2>
            <span>{meta.total} 条记录</span>
          </div>
          <div className="filters">
            <form
              className="search-box"
              onSubmit={(event) => {
                event.preventDefault();
                setAppliedSearch(searchInput.trim());
              }}
            >
              <span aria-hidden="true">⌕</span>
              <input
                aria-label="搜索任务编号或歌曲名"
                placeholder="搜索任务编号 / 歌曲名"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
              />
              <button type="submit">搜索</button>
            </form>
            <select
              aria-label="按状态筛选"
              value={status}
              onChange={(event) => {
                const nextStatus = event.target.value as TaskStatus | "";
                setStatus(nextStatus);
                setRequestStatus(nextStatus);
                setPage(1);
              }}
            >
              <option value="">全部状态</option>
              {TASK_STATUSES.map((taskStatus) => (
                <option value={taskStatus} key={taskStatus}>
                  {STATUS_LABELS[taskStatus]}
                </option>
              ))}
            </select>
            <label className="mine-toggle">
              <input
                type="checkbox"
                checked={myOnly}
                onChange={(event) => {
                  setMyOnly(event.target.checked);
                  setPage(1);
                }}
              />
              <span>只看我的</span>
            </label>
          </div>
        </div>

        {error ? <div className="notice error">{error}</div> : null}
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>优先级</th>
                <th>任务 / 歌曲</th>
                <th>状态</th>
                <th>负责人</th>
                <th>交付日期</th>
                <th aria-label="操作" />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="empty-state">
                    正在加载任务…
                  </td>
                </tr>
              ) : tasks.length ? (
                tasks.map((task) => (
                  <tr key={task.id}>
                    <td>
                      <span className={`priority priority-${task.priority}`}>
                        P{task.priority}
                      </span>
                    </td>
                    <td>
                      <Link className="task-title" to={`/tasks/${task.id}`}>
                        <strong>{task.songName}</strong>
                        <span>{task.taskNo}</span>
                      </Link>
                    </td>
                    <td>
                      <StatusBadge status={task.status} />
                    </td>
                    <td>
                      {task.assigneeName ? (
                        <span className="assignee">
                          <span>{task.assigneeName.slice(0, 1)}</span>
                          {task.assigneeName}
                        </span>
                      ) : (
                        <span className="muted">未分配</span>
                      )}
                    </td>
                    <td>{task.dueDate}</td>
                    <td>
                      <Link className="row-action" to={`/tasks/${task.id}`}>
                        查看 →
                      </Link>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="empty-state">
                    没有符合条件的任务
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="pagination">
          <span>
            第 {meta.page} / {meta.totalPages} 页
          </span>
          <div>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((value) => value - 1)}
            >
              上一页
            </button>
            <button
              type="button"
              disabled={page >= meta.totalPages}
              onClick={() => setPage((value) => value + 1)}
            >
              下一页
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function TaskDetail({ actor }: { actor: TestUser }) {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [task, setTask] = useState<ProductionTask | null>(null);
  const [lyrics, setLyrics] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    getTask(id, actor)
      .then(({ data }) => {
        setTask(data);
        setLyrics(data.lyrics);
        setAudioUrl(data.audioUrl);
      })
      .catch((value: unknown) =>
        setError(value instanceof Error ? value.message : "任务加载失败"),
      )
      .finally(() => setLoading(false));
  }, [actor, id]);

  async function operate(
    action: () => Promise<{ data: ProductionTask }>,
    successMessage: string,
  ) {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const response = await action();
      setTask(response.data);
      setLyrics(response.data.lyrics);
      setAudioUrl(response.data.audioUrl);
      setMessage(successMessage);
    } catch (value) {
      setError(value instanceof Error ? value.message : "操作失败");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <div className="page detail-loading">正在读取任务…</div>;
  }
  if (!task) {
    return (
      <div className="page detail-loading">
        <p>{error || "任务不存在"}</p>
        <button type="button" onClick={() => navigate("/tasks")}>
          返回列表
        </button>
      </div>
    );
  }

  const canClaim = actor.role === "PRODUCER" && task.status === "PENDING";
  const canEdit =
    actor.role === "PRODUCER" &&
    task.assigneeId === actor.id &&
    (task.status === "IN_PROGRESS" || task.status === "REJECTED");
  const canReview = actor.role === "REVIEWER" && task.status === "IN_REVIEW";

  return (
    <div className="page detail-page">
      <Link to="/tasks" className="back-link">
        ← 返回任务队列
      </Link>
      <section className="detail-hero">
        <div>
          <div className="detail-kicker">
            <span className={`priority priority-${task.priority}`}>
              P{task.priority}
            </span>
            <span>{task.taskNo}</span>
          </div>
          <h1>{task.songName}</h1>
          <div className="detail-meta">
            <StatusBadge status={task.status} />
            <span>负责人：{task.assigneeName ?? "未分配"}</span>
            <span>交付：{task.dueDate}</span>
          </div>
        </div>
        {canClaim ? (
          <button
            type="button"
            className="primary-button"
            disabled={saving}
            onClick={() =>
              void operate(() => claimTask(task.id, actor), "任务领取成功")
            }
          >
            领取任务
          </button>
        ) : null}
      </section>

      <section className="workflow-strip" aria-label="生产任务状态流">
        {["待领取", "制作中", "待审核", "完成"].map((label, index) => {
          const progress =
            task.status === "PENDING"
              ? 0
              : task.status === "IN_PROGRESS" || task.status === "REJECTED"
                ? 1
                : task.status === "IN_REVIEW"
                  ? 2
                  : 3;
          return (
            <div className={index <= progress ? "done" : ""} key={label}>
              <span>{index < progress ? "✓" : index + 1}</span>
              <strong>{label}</strong>
            </div>
          );
        })}
      </section>

      {message ? <div className="notice success">{message}</div> : null}
      {error ? <div className="notice error">{error}</div> : null}
      {task.reviewReason ? (
        <div className="review-note">
          <strong>最近驳回原因</strong>
          <p>{task.reviewReason}</p>
        </div>
      ) : null}

      <div className="detail-grid">
        <section className="editor-card">
          <div className="card-heading">
            <div>
              <p className="eyebrow">DELIVERABLE</p>
              <h2>制作内容</h2>
            </div>
            <span>{lyrics.trim().length} 字符</span>
          </div>
          <label>
            <span>歌词内容</span>
            <textarea
              aria-label="歌词内容"
              rows={12}
              value={lyrics}
              disabled={!canEdit}
              onChange={(event) => setLyrics(event.target.value)}
              placeholder="请输入至少 20 个有效字符"
            />
          </label>
          <label>
            <span>音频地址</span>
            <input
              aria-label="音频地址"
              value={audioUrl}
              disabled={!canEdit}
              onChange={(event) => setAudioUrl(event.target.value)}
              placeholder="https://..."
            />
          </label>
          {canEdit ? (
            <div className="editor-actions">
              <button
                type="button"
                className="secondary-button"
                disabled={saving}
                onClick={() =>
                  void operate(
                    () => saveDraft(task.id, actor, { lyrics, audioUrl }),
                    "草稿已保存",
                  )
                }
              >
                保存草稿
              </button>
              <button
                type="button"
                className="primary-button"
                disabled={saving}
                onClick={() =>
                  void operate(
                    () => submitTask(task.id, actor, { lyrics, audioUrl }),
                    "已提交审核",
                  )
                }
              >
                提交审核
              </button>
            </div>
          ) : (
            <p className="permission-hint">
              当前身份无编辑权限，请切换至任务负责人。
            </p>
          )}
        </section>

        <aside className="review-card">
          <p className="eyebrow">QUALITY GATE</p>
          <h2>审核工作台</h2>
          <p className="review-description">
            审核歌词完整性、音频链接与交付要求。驳回时需填写不少于 8
            个字符的原因。
          </p>
          <label>
            <span>审核意见</span>
            <textarea
              aria-label="审核意见"
              rows={7}
              value={reason}
              disabled={!canReview}
              onChange={(event) => setReason(event.target.value)}
              placeholder="通过可留空；驳回必须填写原因"
            />
          </label>
          {canReview ? (
            <div className="review-actions">
              <button
                className="danger-button"
                type="button"
                disabled={saving}
                onClick={() =>
                  void operate(
                    () =>
                      reviewTask(task.id, actor, {
                        decision: "REJECT",
                        reason,
                      }),
                    "任务已驳回",
                  )
                }
              >
                驳回修改
              </button>
              <button
                className="primary-button"
                type="button"
                disabled={saving}
                onClick={() =>
                  void operate(
                    () =>
                      reviewTask(task.id, actor, { decision: "APPROVE" }),
                    "审核已通过",
                  )
                }
              >
                审核通过
              </button>
            </div>
          ) : (
            <p className="permission-hint">
              {task.status !== "IN_REVIEW"
                ? "任务尚未进入待审核状态。"
                : "请切换至审核员身份进行处理。"}
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span className={`status-badge status-${status.toLowerCase()}`}>
      <span />
      {STATUS_LABELS[status]}
    </span>
  );
}

export default App;
