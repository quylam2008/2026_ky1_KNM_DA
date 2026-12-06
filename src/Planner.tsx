import { useMemo, useState } from 'react'
import { vnDate, weekKey, type SessionRecord } from '../supabase/functions/make-server-23149b0b/rules'
import type { StudyTaskView } from './supabase-api'
import { Card, ChoiceList, Segmented, Sheet, Stepper, TextField, btnPrimary, btnSoft } from './ui'
import { SubjectBadge, SubjectGlyph, iconOfTask } from './subjects'
import { colorOfTask, newId, updateUserData, useUserData, type Exam, type ScheduleItem } from './userdata'
import { cancelNotification, notifyRepeating } from './notify'

const dayNames = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7']
const todayKey = () => vnDate(Date.now())
const daysUntil = (date: string) => Math.ceil((new Date(`${date}T00:00:00+07:00`).getTime() - new Date(`${todayKey()}T00:00:00+07:00`).getTime()) / 864e5)
const hoursText = (m: number) => (m >= 60 ? `${Math.round((m / 60) * 10) / 10} giờ` : `${Math.round(m)} phút`)
// Mã thông báo lịch học: 5000 + vị trí, đủ tách khỏi các thông báo khác.
const scheduleNotifyId = (index: number) => 5000 + index

export function rescheduleReminders(schedule: ScheduleItem[], tasks: StudyTaskView[]) {
  for (let i = 0; i < 60; i++) cancelNotification(scheduleNotifyId(i))
  schedule.slice(0, 60).forEach((item, i) => {
    const [h, m] = item.time.split(':').map(Number)
    const task = tasks.find((t) => t.id === item.taskId)
    void notifyRepeating(scheduleNotifyId(i), `Tới giờ học ${task?.name ?? ''}`.trim(), `${item.minutes} phút theo lịch của bạn. Mở Focust để bắt đầu.`, h, m, item.day + 1)
  })
}

// Kế hoạch ôn thi: chương còn lại chia đều cho số ngày còn lại (mỗi chương ước 90 phút).
export const examPlan = (exam: Exam) => {
  const days = Math.max(1, daysUntil(exam.date))
  const left = Math.max(0, (exam.chapters ?? 0) - (exam.doneChapters ?? 0))
  return { days, left, minutesPerDay: left ? Math.ceil((left * 90) / days / 5) * 5 : 0 }
}

export default function Planner({ tasks, sessions }: { tasks: StudyTaskView[]; sessions: SessionRecord[] }) {
  const [tab, setTab] = useState<'today' | 'goals' | 'exams' | 'schedule'>('today')
  return (
    <section className="space-y-3 px-5 pb-10">
      <Segmented value={tab} onChange={setTab} options={[['today', 'Hôm nay'], ['goals', 'Mục tiêu'], ['exams', 'Kỳ thi'], ['schedule', 'Lịch học']]} />
      {tab === 'today' && <TodayPlan tasks={tasks} sessions={sessions} />}
      {tab === 'goals' && <GoalsPlan tasks={tasks} sessions={sessions} />}
      {tab === 'exams' && <ExamsPlan tasks={tasks} />}
      {tab === 'schedule' && <SchedulePlan tasks={tasks} />}
    </section>
  )
}

function TodayPlan({ tasks, sessions }: { tasks: StudyTaskView[]; sessions: SessionRecord[] }) {
  const userData = useUserData()
  const today = todayKey()
  const review = userData.reviews[today]
  const yesterday = userData.reviews[new Date(Date.now() - 864e5 + 7 * 3600e3).toISOString().slice(0, 10)]
  const isRest = userData.restDays.includes(today)
  const todayMinutes = sessions.filter((s) => s.status !== 'failed' && vnDate(s.completedAt) === today).reduce((a, s) => a + s.minutes, 0)
  return (
    <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
      {yesterday?.tomorrow && (
        <Card className="bg-[#fff6e3] lg:col-span-2">
          <p className="text-[10px] font-bold uppercase tracking-wider text-[#a3762e]">Mục tiêu bạn đặt hôm qua</p>
          <p className="mt-1 text-sm font-semibold text-[#5b430c]">{yesterday.tomorrow}</p>
        </Card>
      )}
      <TodoList tasks={tasks} />
      <div className="space-y-3">
        <Card>
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-serif text-base font-bold text-[#173e2f]">Ngày nghỉ</h3>
              <p className="text-xs text-[#5d6f64]">Đánh dấu hôm nay là ngày nghỉ, chuỗi ngày học không bị mất.</p>
            </div>
            <button
              onClick={() => updateUserData((c) => ({ restDays: isRest ? c.restDays.filter((d) => d !== today) : [...c.restDays, today].slice(-60) }))}
              className={`${isRest ? btnPrimary : btnSoft} shrink-0 whitespace-nowrap`}
            >
              {isRest ? '😴 Đang nghỉ' : 'Nghỉ hôm nay'}
            </button>
          </div>
        </Card>
        <DailyReview today={today} existing={review} todayMinutes={todayMinutes} />
      </div>
    </div>
  )
}

export function TodoList({ tasks, compact = false }: { tasks: StudyTaskView[]; compact?: boolean }) {
  const userData = useUserData()
  const [text, setText] = useState('')
  const [taskId, setTaskId] = useState('')
  const todos = userData.todos
  const open = todos.filter((t) => !t.done)
  const done = todos.filter((t) => t.done)
  const add = () => {
    if (!text.trim()) return
    updateUserData((c) => ({ todos: [{ id: newId(), text: text.trim(), taskId: taskId || undefined, done: false, createdAt: new Date().toISOString() }, ...c.todos].slice(0, 200) }))
    setText('')
  }
  const toggle = (id: string) => updateUserData((c) => ({ todos: c.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }))
  const list = compact ? open.slice(0, 4) : [...open, ...done.slice(0, 10)]
  return (
    <Card>
      <h3 className="mb-3 font-serif text-base font-bold text-[#173e2f]">Việc cần làm {open.length > 0 && <span className="text-xs font-semibold text-[#8b968f]">({open.length})</span>}</h3>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
        className="flex gap-2"
      >
        <input value={text} onChange={(e) => setText(e.target.value)} maxLength={120} placeholder="Thêm việc, ví dụ: Làm bài tập chương 2" className="min-w-0 flex-1 rounded-2xl bg-[#f3f6f2] px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-[#174d38]/20" />
        <button disabled={!text.trim()} className="rounded-2xl bg-[#174d38] px-4 text-sm font-bold text-white disabled:opacity-40">+</button>
      </form>
      {!compact && tasks.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {tasks.map((task, i) => (
            <button key={task.id} type="button" onClick={() => setTaskId(taskId === task.id ? '' : task.id)} className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${taskId === task.id ? 'bg-[#174d38] text-white' : 'bg-[#f3f6f2] text-[#4c6156]'}`}>
              <SubjectBadge task={task} index={i} size={18} />
              {task.name}
            </button>
          ))}
        </div>
      )}
      <ul className="mt-3 space-y-1.5">
        {list.map((todo) => {
          const task = tasks.find((t) => t.id === todo.taskId)
          return (
            <li key={todo.id} className="group flex items-center gap-3 rounded-xl px-1 py-1.5">
              <button aria-label={todo.done ? 'Bỏ đánh dấu' : 'Đánh dấu xong'} onClick={() => toggle(todo.id)} className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2 text-xs font-bold transition ${todo.done ? 'border-[#2f7d57] bg-[#2f7d57] text-white' : 'border-[#c9d4c8] text-transparent hover:border-[#2f7d57]'}`}>
                ✓
              </button>
              <span className={`min-w-0 flex-1 text-sm ${todo.done ? 'text-[#a1ada6] line-through' : 'text-[#173e2f]'}`}>{todo.text}</span>
              {task && (
                <span className="flex max-w-[45%] shrink-0 items-center gap-1 rounded-full py-0.5 pl-1 pr-2 text-[10px] font-semibold text-white" style={{ background: colorOfTask(userData, task.id, tasks.indexOf(task)) }}>
                  <SubjectGlyph icon={iconOfTask(userData, task)} size={13} />
                  <span className="truncate">{task.name}</span>
                </span>
              )}
              {!compact && (
                <button aria-label="Xoá việc" onClick={() => updateUserData((c) => ({ todos: c.todos.filter((t) => t.id !== todo.id) }))} className="text-[#b9c2bc] opacity-0 transition group-hover:opacity-100 focus:opacity-100">
                  ✕
                </button>
              )}
            </li>
          )
        })}
        {list.length === 0 && <li className="py-2 text-center text-xs text-[#8b968f]">Chưa có việc nào. Thêm việc để tập trung đúng chỗ.</li>}
      </ul>
    </Card>
  )
}

function DailyReview({ today, existing, todayMinutes }: { today: string; existing?: { rating: number; text: string; tomorrow: string }; todayMinutes: number }) {
  const [rating, setRating] = useState(existing?.rating ?? 0)
  const [text, setText] = useState(existing?.text ?? '')
  const [tomorrow, setTomorrow] = useState(existing?.tomorrow ?? '')
  const [saved, setSaved] = useState(Boolean(existing))
  return (
    <Card>
      <h3 className="font-serif text-base font-bold text-[#173e2f]">Tổng kết cuối ngày</h3>
      <p className="mb-3 text-xs text-[#5d6f64]">Hôm nay bạn đã học {hoursText(todayMinutes)}. Bạn thấy ngày học thế nào?</p>
      <div className="mb-3 flex gap-1.5">
        {['😫', '😕', '🙂', '😊', '🤩'].map((face, i) => (
          <button key={face} onClick={() => { setRating(i + 1); setSaved(false) }} className={`grid h-11 flex-1 place-items-center rounded-2xl text-2xl transition ${rating === i + 1 ? 'scale-105 bg-[#174d38]' : 'bg-[#f3f6f2] hover:bg-[#e8efe7]'}`}>
            {face}
          </button>
        ))}
      </div>
      <div className="space-y-2">
        <TextField value={text} onChange={(v) => { setText(v); setSaved(false) }} placeholder="Hôm nay học được gì?" maxLength={300} />
        <TextField value={tomorrow} onChange={(v) => { setTomorrow(v); setSaved(false) }} placeholder="Mục tiêu cho ngày mai" maxLength={150} />
      </div>
      <button
        disabled={!rating || saved}
        onClick={() => {
          updateUserData((c) => ({ reviews: Object.fromEntries(Object.entries({ ...c.reviews, [today]: { rating, text: text.trim(), tomorrow: tomorrow.trim() } }).slice(-90)) }))
          setSaved(true)
        }}
        className={`${btnPrimary} mt-3 w-full`}
      >
        {saved ? '✓ Đã lưu tổng kết' : 'Lưu tổng kết'}
      </button>
    </Card>
  )
}

function GoalsPlan({ tasks, sessions }: { tasks: StudyTaskView[]; sessions: SessionRecord[] }) {
  const userData = useUserData()
  const week = weekKey(todayKey())
  const weekSessions = sessions.filter((s) => s.status !== 'failed' && weekKey(vnDate(s.completedAt)) === week)
  const weekMinutes = weekSessions.reduce((a, s) => a + s.minutes, 0)
  const bySubject = useMemo(() => {
    const map = new Map<string, number>()
    weekSessions.forEach((s) => map.set(s.taskId, (map.get(s.taskId) ?? 0) + s.minutes))
    return map
  }, [weekSessions])
  const weekGoal = userData.weeklyGoalHours * 60
  return (
    <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
      <Card>
        <h3 className="font-serif text-base font-bold text-[#173e2f]">Mục tiêu tuần này</h3>
        <div className="my-4 flex items-end justify-between">
          <b className="font-serif text-3xl text-[#173e2f]">{hoursText(weekMinutes)}</b>
          <span className="text-xs text-[#7c8b82]">/ {userData.weeklyGoalHours} giờ</span>
        </div>
        <div className="mb-4 h-3 overflow-hidden rounded-full bg-[#eaf0e9]">
          <div className="h-full rounded-full bg-gradient-to-r from-[#3f9a62] to-[#174d38]" style={{ width: `${Math.min(100, (weekMinutes / (weekGoal || 1)) * 100)}%` }} />
        </div>
        <Stepper label="Giờ mỗi tuần" value={userData.weeklyGoalHours} onChange={(weeklyGoalHours) => updateUserData({ weeklyGoalHours })} min={1} max={100} unit="giờ" />
      </Card>
      <Card>
        <h3 className="mb-3 font-serif text-base font-bold text-[#173e2f]">Mục tiêu theo môn (giờ/tuần)</h3>
        <div className="space-y-3">
          {tasks.filter((t) => !userData.archivedTaskIds.includes(t.id)).map((task, i) => {
            const goal = userData.subjectGoals[task.id] ?? 0
            const done = bySubject.get(task.id) ?? 0
            const color = colorOfTask(userData, task.id, i)
            return (
              <div key={task.id}>
                <div className="flex items-center gap-2 text-sm">
                  <SubjectBadge task={task} index={i} size={28} />
                  <span className="min-w-0 flex-1 truncate font-semibold text-[#173e2f]">{task.name}</span>
                  <span className="text-xs text-[#7c8b82]">{hoursText(done)}{goal ? ` / ${goal} giờ` : ''}</span>
                  <div className="flex items-center gap-1">
                    <button aria-label={`Giảm mục tiêu ${task.name}`} onClick={() => updateUserData((c) => ({ subjectGoals: { ...c.subjectGoals, [task.id]: Math.max(0, goal - 1) } }))} className="grid h-7 w-7 place-items-center rounded-lg bg-[#eaf0e9] font-bold">−</button>
                    <span className="w-5 text-center text-xs font-bold">{goal}</span>
                    <button aria-label={`Tăng mục tiêu ${task.name}`} onClick={() => updateUserData((c) => ({ subjectGoals: { ...c.subjectGoals, [task.id]: Math.min(40, goal + 1) } }))} className="grid h-7 w-7 place-items-center rounded-lg bg-[#eaf0e9] font-bold">+</button>
                  </div>
                </div>
                {goal > 0 && (
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#eef3ed]">
                    <div className="h-full rounded-full" style={{ width: `${Math.min(100, (done / (goal * 60)) * 100)}%`, background: color }} />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </Card>
    </div>
  )
}

function ExamsPlan({ tasks }: { tasks: StudyTaskView[] }) {
  const userData = useUserData()
  const [editing, setEditing] = useState<Exam | 'new' | null>(null)
  const exams = [...userData.exams].sort((a, b) => a.date.localeCompare(b.date))
  return (
    <div className="space-y-3">
      <button onClick={() => setEditing('new')} className={`${btnPrimary} w-full`}>+ Thêm kỳ thi</button>
      <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
        {exams.map((exam) => {
          const plan = examPlan(exam)
          const days = daysUntil(exam.date)
          const task = tasks.find((t) => t.id === exam.taskId)
          return (
            <Card key={exam.id}>
              <div className="flex items-start gap-3">
                <div className={`grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-center ${days <= 3 ? 'bg-[#fde8e4] text-[#b3574a]' : days <= 14 ? 'bg-[#fff6e3] text-[#a3762e]' : 'bg-[#e7f1e8] text-[#2f7d57]'}`}>
                  <span>
                    <b className="block font-serif text-2xl leading-none">{days < 0 ? '✓' : days}</b>
                    <span className="text-[9px] font-bold">{days < 0 ? 'đã thi' : days === 0 ? 'hôm nay' : 'ngày nữa'}</span>
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <b className="block truncate text-base text-[#173e2f]">{exam.name}</b>
                  <p className="text-xs text-[#7c8b82]">{new Date(exam.date).toLocaleDateString('vi-VN', { weekday: 'long', day: 'numeric', month: 'numeric' })}{task ? ` · ${task.name}` : ''}</p>
                  {exam.chapters ? (
                    <>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#eef3ed]">
                          <div className="h-full rounded-full bg-[#2f7d57]" style={{ width: `${((exam.doneChapters ?? 0) / exam.chapters) * 100}%` }} />
                        </div>
                        <span className="text-[11px] font-semibold text-[#4c6156]">{exam.doneChapters ?? 0}/{exam.chapters} chương</span>
                      </div>
                      {days >= 0 && plan.left > 0 && <p className="mt-2 rounded-xl bg-[#f3f7f2] px-3 py-2 text-xs text-[#315140]">📌 Kế hoạch: học khoảng <b>{hoursText(plan.minutesPerDay)}/ngày</b> để ôn xong {plan.left} chương còn lại.</p>}
                    </>
                  ) : null}
                </div>
              </div>
              <div className="mt-3 flex gap-2">
                {exam.chapters ? (
                  <button onClick={() => updateUserData((c) => ({ exams: c.exams.map((e) => (e.id === exam.id ? { ...e, doneChapters: Math.min(e.chapters ?? 0, (e.doneChapters ?? 0) + 1) } : e)) }))} className="flex-1 rounded-xl bg-[#eaf0e9] py-2 text-xs font-bold text-[#315140]">
                    +1 chương đã ôn
                  </button>
                ) : null}
                <button onClick={() => setEditing(exam)} className="rounded-xl bg-[#f3f6f2] px-3 py-2 text-xs font-semibold text-[#4c6156]">Sửa</button>
              </div>
            </Card>
          )
        })}
      </div>
      {exams.length === 0 && <p className="py-6 text-center text-sm text-[#8b968f]">Thêm ngày thi để app đếm ngược và chia giờ ôn mỗi ngày giúp bạn.</p>}
      {editing && <ExamForm exam={editing === 'new' ? null : editing} tasks={tasks} onClose={() => setEditing(null)} />}
    </div>
  )
}

function ExamForm({ exam, tasks, onClose }: { exam: Exam | null; tasks: StudyTaskView[]; onClose: () => void }) {
  const [name, setName] = useState(exam?.name ?? '')
  const [date, setDate] = useState(exam?.date ?? new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10))
  const [taskId, setTaskId] = useState(exam?.taskId ?? '')
  const [chapters, setChapters] = useState(exam?.chapters ?? 0)
  const save = () => {
    const next: Exam = { id: exam?.id ?? newId(), name: name.trim(), date, taskId: taskId || undefined, chapters: chapters || undefined, doneChapters: Math.min(exam?.doneChapters ?? 0, chapters) }
    updateUserData((c) => ({ exams: exam ? c.exams.map((e) => (e.id === exam.id ? next : e)) : [...c.exams, next] }))
    onClose()
  }
  return (
    <Sheet title={exam ? 'Sửa kỳ thi' : 'Kỳ thi mới'} onClose={onClose}>
      <div className="space-y-3">
        <TextField label="Tên kỳ thi" value={name} onChange={setName} maxLength={60} placeholder="Ví dụ: Thi cuối kỳ Toán" />
        <TextField label="Ngày thi" type="date" value={date} onChange={setDate} />
        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#557163]">Môn học</p>
          <div className="flex flex-wrap gap-1.5">
            {tasks.map((task) => (
              <button key={task.id} onClick={() => setTaskId(taskId === task.id ? '' : task.id)} className={`rounded-full px-3 py-1.5 text-xs font-semibold ${taskId === task.id ? 'bg-[#174d38] text-white' : 'bg-white text-[#315140] shadow-sm'}`}>
                {task.name}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#557163]">Số chương cần ôn (để app chia kế hoạch)</p>
          <Stepper value={chapters} onChange={setChapters} min={0} max={50} unit="chương" />
        </div>
        <button disabled={name.trim().length < 2 || !date} onClick={save} className={`${btnPrimary} w-full`}>Lưu kỳ thi</button>
        {exam && (
          <button onClick={() => { updateUserData((c) => ({ exams: c.exams.filter((e) => e.id !== exam.id) })); onClose() }} className={`${btnSoft} w-full text-[#b3574a]`}>
            Xoá kỳ thi
          </button>
        )}
      </div>
    </Sheet>
  )
}

function SchedulePlan({ tasks }: { tasks: StudyTaskView[] }) {
  const userData = useUserData()
  const [adding, setAdding] = useState(false)
  const order = [1, 2, 3, 4, 5, 6, 0]
  const remove = (id: string) => {
    const schedule = userData.schedule.filter((s) => s.id !== id)
    updateUserData({ schedule })
    rescheduleReminders(schedule, tasks)
  }
  return (
    <div className="space-y-3">
      <button onClick={() => setAdding(true)} className={`${btnPrimary} w-full`}>+ Thêm buổi học</button>
      <p className="text-xs text-[#5d6f64]">Tới giờ, Focust gửi thông báo nhắc bạn vào học.</p>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {order.map((day) => {
          const items = userData.schedule.filter((s) => s.day === day).sort((a, b) => a.time.localeCompare(b.time))
          const isToday = new Date().getDay() === day
          return (
            <Card key={day} className={isToday ? 'ring-2 ring-[#d7b565]' : ''}>
              <p className="mb-2 text-xs font-bold text-[#173e2f]">{dayNames[day]} {isToday && <span className="text-[#a3762e]">· hôm nay</span>}</p>
              <div className="space-y-1.5">
                {items.map((item) => {
                  const task = tasks.find((t) => t.id === item.taskId)
                  return (
                    <div key={item.id} className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-xs text-white" style={{ background: task ? colorOfTask(userData, task.id, tasks.indexOf(task)) : '#8b968f' }}>
                      {task && <SubjectGlyph icon={iconOfTask(userData, task)} size={15} />}
                      <b>{item.time}</b>
                      <span className="min-w-0 flex-1 truncate">{task?.name ?? 'Môn đã xoá'} · {item.minutes}′</span>
                      <button aria-label="Xoá buổi học" onClick={() => remove(item.id)} className="opacity-70 hover:opacity-100">✕</button>
                    </div>
                  )
                })}
                {!items.length && <p className="text-[11px] text-[#a1ada6]">Trống</p>}
              </div>
            </Card>
          )
        })}
      </div>
      {adding && (
        <ScheduleForm
          tasks={tasks}
          onClose={() => setAdding(false)}
          onSave={(item) => {
            const schedule = [...userData.schedule, item]
            updateUserData({ schedule })
            rescheduleReminders(schedule, tasks)
            setAdding(false)
          }}
        />
      )}
    </div>
  )
}

function ScheduleForm({ tasks, onSave, onClose }: { tasks: StudyTaskView[]; onSave: (item: ScheduleItem) => void; onClose: () => void }) {
  const userData = useUserData()
  const [days, setDays] = useState<number[]>([new Date().getDay()])
  const [hour, setHour] = useState(20)
  const [minute, setMinute] = useState(0)
  const [taskId, setTaskId] = useState(tasks[0]?.id ?? '')
  const [minutes, setMinutes] = useState(tasks[0]?.durationMinutes ?? 45)
  return (
    <Sheet title="Buổi học mới" onClose={onClose}>
      <div className="space-y-3">
        <div>
          <p className="mb-1.5 text-xs font-semibold text-[#557163]">Ngày trong tuần</p>
          <div className="grid grid-cols-7 gap-1">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <button key={d} onClick={() => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d])} className={`rounded-xl py-2 text-[11px] font-bold ${days.includes(d) ? 'bg-[#174d38] text-white' : 'bg-white text-[#315140] shadow-sm'}`}>
                {d === 0 ? 'CN' : `T${d + 1}`}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Stepper label="Giờ" value={hour} onChange={setHour} min={0} max={23} />
          <Stepper label="Phút" value={minute} onChange={setMinute} min={0} max={55} step={5} />
        </div>
        <ChoiceList
          value={taskId}
          onPick={(id) => {
            setTaskId(id)
            setMinutes(tasks.find((t) => t.id === id)?.durationMinutes ?? minutes)
          }}
          options={tasks.map((task, i) => ({ value: task.id, label: task.name, icon: <SubjectBadge task={task} index={i} size={30} /> }))}
        />
        <Stepper label="Thời lượng" value={minutes} onChange={setMinutes} min={10} max={240} step={5} unit="phút" />
        <button
          disabled={!taskId || !days.length}
          onClick={() => days.forEach((day) => onSave({ id: newId(), day, time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`, taskId, minutes }))}
          className={`${btnPrimary} w-full`}
        >
          Lưu lịch
        </button>
      </div>
    </Sheet>
  )
}

// Thẻ nhỏ trên Trang chủ: kỳ thi gần nhất và buổi học hôm nay.
export function TodayGlance({ tasks, onOpen }: { tasks: StudyTaskView[]; onOpen: () => void }) {
  const userData = useUserData()
  const nextExam = [...userData.exams].filter((e) => daysUntil(e.date) >= 0).sort((a, b) => a.date.localeCompare(b.date))[0]
  const today = new Date().getDay()
  const slots = userData.schedule.filter((s) => s.day === today).sort((a, b) => a.time.localeCompare(b.time))
  if (!nextExam && !slots.length) return null
  return (
    <button onClick={onOpen} className="mx-5 mt-4 grid w-[calc(100%-40px)] gap-2 text-left sm:grid-cols-2">
      {nextExam && (
        <span className="flex items-center gap-3 rounded-[22px] bg-white p-3 shadow-[0_6px_18px_rgba(23,62,47,.05)]">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#fff6e3] font-serif text-xl font-bold text-[#a3762e]">{daysUntil(nextExam.date)}</span>
          <span className="min-w-0">
            <b className="block truncate text-sm text-[#173e2f]">{nextExam.name}</b>
            <span className="text-[11px] text-[#7c8b82]">{daysUntil(nextExam.date) === 0 ? 'Thi hôm nay, cố lên!' : `còn ${daysUntil(nextExam.date)} ngày`}{nextExam.chapters ? ` · ${hoursText(examPlan(nextExam).minutesPerDay)}/ngày` : ''}</span>
          </span>
        </span>
      )}
      {slots.length > 0 && (
        <span className="flex items-center gap-3 rounded-[22px] bg-white p-3 shadow-[0_6px_18px_rgba(23,62,47,.05)]">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-[#e7f1e8] text-xl">🗓️</span>
          <span className="min-w-0">
            <b className="block truncate text-sm text-[#173e2f]">Lịch hôm nay: {slots.length} buổi</b>
            <span className="block truncate text-[11px] text-[#7c8b82]">{slots.map((s) => `${s.time} ${tasks.find((t) => t.id === s.taskId)?.name ?? ''}`).join(' · ')}</span>
          </span>
        </span>
      )}
    </button>
  )
}
