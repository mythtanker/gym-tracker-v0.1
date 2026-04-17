import { useState, useMemo, useRef, useEffect } from 'react'
import './App.css'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

function save(key, data) { localStorage.setItem(key, JSON.stringify(data)) }
function load(key) {
  const data = localStorage.getItem(key)
  return data ? JSON.parse(data) : []
}

const EXPORT_VERSION = 1
const PROFILES_KEY = 'profiles'
const CURRENT_PROFILE_KEY = 'currentProfileId'
const DEFAULT_PROFILE = { id: 'default', name: 'Основной' }

/** Для сопоставления упражнений: регистр, пробелы, ё/е */
function normalizeExerciseName(name) {
  if (!name || typeof name !== 'string') return ''
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/ё/g, 'е')
}

function loadCollapsedSet(key) {
  const raw = localStorage.getItem(key)
  if (!raw) return new Set()
  try {
    const arr = JSON.parse(raw)
    return Array.isArray(arr) ? new Set(arr) : new Set()
  } catch {
    return new Set()
  }
}

function saveCollapsedSet(key, set) {
  save(key, [...set])
}

function loadProfiles() {
  const raw = load(PROFILES_KEY)
  if (!Array.isArray(raw) || raw.length === 0) return [DEFAULT_PROFILE]
  return raw
    .filter(p => p && typeof p.id === 'string' && typeof p.name === 'string')
    .map(p => ({ id: p.id, name: p.name }))
}

function groupWorkoutsByYearMonth(workouts) {
  const sorted = [...workouts].sort((a, b) => new Date(b.date) - new Date(a.date))
  const byYear = new Map()
  for (const w of sorted) {
    const d = new Date(w.date + 'T12:00:00')
    const year = d.getFullYear()
    const month = d.getMonth()
    const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`
    if (!byYear.has(year)) byYear.set(year, new Map())
    const byMonth = byYear.get(year)
    if (!byMonth.has(monthKey)) {
      byMonth.set(monthKey, {
        key: monthKey,
        monthLabel: d.toLocaleDateString('ru-RU', { month: 'long' }),
        workouts: []
      })
    }
    byMonth.get(monthKey).workouts.push(w)
  }
  const years = [...byYear.keys()].sort((a, b) => b - a)
  return years.map(year => ({
    year,
    months: [...byYear.get(year).keys()]
      .sort((a, b) => b.localeCompare(a))
      .map(k => byYear.get(year).get(k))
  }))
}

export default function App() {
  const [profiles, setProfiles] = useState(() => loadProfiles())
  const [currentProfileId, setCurrentProfileId] = useState(() => {
    return localStorage.getItem(CURRENT_PROFILE_KEY) || DEFAULT_PROFILE.id
  })
  const [workouts, setWorkouts]   = useState([])
  const [templates, setTemplates] = useState([])
  const [modal, setModal]         = useState(null)
  const [menuOpen, setMenuOpen]   = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState(null)
  const [selectedWorkout, setSelectedWorkout]   = useState(null)
  const [editingWorkout, setEditingWorkout]     = useState(null) // тренировка на редактирование
  const [deleteConfirm, setDeleteConfirm]       = useState(null)
  const [progressModal, setProgressModal]       = useState(null) // { exerciseName, workouts }
  const [templateHistoryTemplate, setTemplateHistoryTemplate] = useState(null)
  const [collapsedYears, setCollapsedYears]   = useState(() => loadCollapsedSet('collapsedYears'))
  const [collapsedMonths, setCollapsedMonths] = useState(() => loadCollapsedSet('collapsedMonths'))
  const importInputRef = useRef(null)

  const groupedWorkouts = useMemo(() => groupWorkoutsByYearMonth(workouts), [workouts])
  const currentProfile = useMemo(
    () => profiles.find(p => p.id === currentProfileId) || profiles[0] || DEFAULT_PROFILE,
    [profiles, currentProfileId]
  )

  useEffect(() => {
    setWorkouts(load(`workouts:${currentProfileId}`))
    setTemplates(load(`templates:${currentProfileId}`))
    localStorage.setItem(CURRENT_PROFILE_KEY, currentProfileId)
  }, [currentProfileId])

  function persistWorkouts(next) {
    setWorkouts(next)
    save(`workouts:${currentProfileId}`, next)
  }

  function persistTemplates(next) {
    setTemplates(next)
    save(`templates:${currentProfileId}`, next)
  }

  function handleAddWorkout(newWorkout) {
    const updated = [newWorkout, ...workouts]
    persistWorkouts(updated)
    setModal(null)
    setSelectedTemplate(null)
    setMenuOpen(false)
  }

  // Редактирование: находим тренировку по id и заменяем
  function handleEditWorkout(updatedWorkout) {
    const updated = workouts.map(w => w.id === updatedWorkout.id ? updatedWorkout : w)
    persistWorkouts(updated)
    setEditingWorkout(null)
    setSelectedWorkout(updatedWorkout) // возвращаемся в детальный вид с новыми данными
  }

  function handleAddTemplate(newTemplate) {
    const updated = [newTemplate, ...templates]
    persistTemplates(updated)
    setModal(null)
    setMenuOpen(false)
  }

  function handleDeleteConfirmed() {
    if (!deleteConfirm) return
    if (deleteConfirm.type === 'workout') {
      const updated = workouts.filter(w => w.id !== deleteConfirm.id)
      persistWorkouts(updated)
      setSelectedWorkout(null)
    } else {
      const updated = templates.filter(t => t.id !== deleteConfirm.id)
      persistTemplates(updated)
    }
    setDeleteConfirm(null)
  }

  function openTemplateForWorkout(template) {
    setSelectedTemplate(template)
    setModal('create')
  }

  function handleCreateProfile() {
    const name = window.prompt('Название профиля (например: Даня, Андрей)')
    if (!name || !name.trim()) return
    const nextProfile = {
      id: `p-${Date.now().toString(36)}`,
      name: name.trim()
    }
    const nextProfiles = [...profiles, nextProfile]
    setProfiles(nextProfiles)
    save(PROFILES_KEY, nextProfiles)
    setCurrentProfileId(nextProfile.id)
  }

  function toggleYearCollapse(year) {
    const y = String(year)
    setCollapsedYears(prev => {
      const next = new Set(prev)
      if (next.has(y)) next.delete(y)
      else next.add(y)
      saveCollapsedSet('collapsedYears', next)
      return next
    })
  }

  function toggleMonthCollapse(monthKey) {
    setCollapsedMonths(prev => {
      const next = new Set(prev)
      if (next.has(monthKey)) next.delete(monthKey)
      else next.add(monthKey)
      saveCollapsedSet('collapsedMonths', next)
      return next
    })
  }

  function exportJson() {
    const payload = {
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      profileId: currentProfile.id,
      profileName: currentProfile.name,
      workouts,
      templates
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    const safeProfile = currentProfile.name.toLowerCase().replace(/\s+/g, '-')
    a.download = `gym-tracker-${safeProfile}-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  function mergeById(existing, incoming, idKey = 'id') {
    const map = new Map()
    for (const item of existing) map.set(item[idKey], item)
    for (const item of incoming) map.set(item[idKey], item)
    return [...map.values()]
  }

  function applyImportedData(data, mode) {
    let nextWorkouts = workouts
    let nextTemplates = templates
    if (mode === 'replace') {
      nextWorkouts = Array.isArray(data.workouts) ? data.workouts : []
      nextTemplates = Array.isArray(data.templates) ? data.templates : []
    } else {
      nextWorkouts = mergeById(workouts, data.workouts || [])
      nextTemplates = mergeById(templates, data.templates || [])
      nextWorkouts.sort((a, b) => new Date(b.date) - new Date(a.date))
    }
    persistWorkouts(nextWorkouts)
    persistTemplates(nextTemplates)
  }

  function handleImportFile(e) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result)
        if (!data || typeof data !== 'object') {
          alert('Неверный формат файла')
          return
        }
        if (!Array.isArray(data.workouts) || !Array.isArray(data.templates)) {
          alert('В файле должны быть массивы workouts и templates')
          return
        }
        const mode = window.confirm(
          'OK — заменить все данные в приложении содержимым файла.\n\nОтмена — объединить с текущими (по id последняя версия побеждает).'
        ) ? 'replace' : 'merge'
        applyImportedData(data, mode)
        alert(mode === 'replace' ? 'Данные заменены.' : 'Данные объединены.')
      } catch {
        alert('Не удалось прочитать JSON')
      }
    }
    reader.readAsText(file, 'UTF-8')
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Gym Tracker</h1>
        <div className="menu-block">
          <div className="menu-top-buttons">
            <button className="btn-primary" onClick={() => setMenuOpen(o => !o)}>
              {menuOpen ? '✕ Закрыть' : '+ Новая тренировка'}
            </button>
            <div className="profile-switcher">
              <select
                className="profile-select"
                value={currentProfile.id}
                onChange={e => setCurrentProfileId(e.target.value)}
                title="Текущий профиль"
              >
                {profiles.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              <button type="button" className="btn-outline" onClick={handleCreateProfile} title="Добавить профиль">
                + Профиль
              </button>
            </div>
            <button className="btn-outline" onClick={() => { setModal('templates'); setMenuOpen(false) }}>
              Шаблоны
            </button>
            <button type="button" className="btn-outline" onClick={exportJson} title="Сохранить workouts и шаблоны в файл">
              Экспорт
            </button>
            <button
              type="button"
              className="btn-outline"
              onClick={() => importInputRef.current?.click()}
              title="Загрузить JSON (замена или объединение)"
            >
              Импорт
            </button>
            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              className="visually-hidden"
              onChange={handleImportFile}
            />
          </div>
          <div className={`accordion ${menuOpen ? 'open' : ''}`}>
            <button className="accordion-item" onClick={() => { setModal('create'); setMenuOpen(false) }}>
              <span className="acc-icon">🏋️</span> Создать тренировку
            </button>
            <button className="accordion-item" onClick={() => { setModal('templates'); setMenuOpen(false) }}>
              <span className="acc-icon">📋</span> Сохранённые шаблоны
            </button>
            <button className="accordion-item" onClick={() => { setModal('newTemplate'); setMenuOpen(false) }}>
              <span className="acc-icon">✚</span> Создать новый шаблон
            </button>
          </div>
        </div>
      </header>

      <main className="workout-list">
        {workouts.length === 0 ? (
          <p className="empty-state">Нет тренировок. Создай первую!</p>
        ) : (
          groupedWorkouts.map(({ year, months }) => {
            const yearKey = String(year)
            const yearCollapsed = collapsedYears.has(yearKey)
            return (
              <section key={yearKey} className="workout-year-block">
                <div className="workout-group-heading">
                  <button
                    type="button"
                    className="collapse-toggle"
                    onClick={() => toggleYearCollapse(year)}
                    aria-expanded={!yearCollapsed}
                    title={yearCollapsed ? 'Развернуть год' : 'Свернуть год'}
                  >
                    <span className={`collapse-arrow ${yearCollapsed ? 'collapsed' : ''}`} aria-hidden>▼</span>
                  </button>
                  <span className="workout-group-title">{year}</span>
                </div>
                {!yearCollapsed && months.map(month => {
                  const monthCollapsed = collapsedMonths.has(month.key)
                  return (
                    <div key={month.key} className="workout-month-block">
                      <div className="workout-group-heading workout-month-heading">
                        <button
                          type="button"
                          className="collapse-toggle"
                          onClick={() => toggleMonthCollapse(month.key)}
                          aria-expanded={!monthCollapsed}
                          title={monthCollapsed ? 'Развернуть месяц' : 'Свернуть месяц'}
                        >
                          <span className={`collapse-arrow ${monthCollapsed ? 'collapsed' : ''}`} aria-hidden>▼</span>
                        </button>
                        <span className="workout-group-subtitle">
                          {month.monthLabel.charAt(0).toUpperCase() + month.monthLabel.slice(1)}
                        </span>
                      </div>
                      {!monthCollapsed && (
                        <div className="workout-month-cards">
                          {month.workouts.map(workout => (
                            <WorkoutCard
                              key={workout.id}
                              workout={workout}
                              onClick={() => setSelectedWorkout(workout)}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })}
              </section>
            )
          })
        )}
      </main>

      {/* Детальный вид */}
      {selectedWorkout && !editingWorkout && (
  <WorkoutModal
    workout={selectedWorkout}
    onClose={() => setSelectedWorkout(null)}
    onDelete={() => setDeleteConfirm({ type: 'workout', id: selectedWorkout.id })}
    onEdit={() => setEditingWorkout(selectedWorkout)}
    onExerciseClick={(name) => setProgressModal({ exerciseName: name, workouts })}
    />
      )}

    {progressModal && (
      <ProgressModal
        exerciseName={progressModal.exerciseName}
        workouts={progressModal.workouts}
        onClose={() => setProgressModal(null)}
      />
    )}

      {templateHistoryTemplate && (
        <TemplateHistoryModal
          template={templateHistoryTemplate}
          workouts={workouts}
          onClose={() => setTemplateHistoryTemplate(null)}
          onOpenWorkout={w => { setTemplateHistoryTemplate(null); setSelectedWorkout(w) }}
          onExerciseProgress={name => {
            const list = workouts
              .filter(w => w.templateId === templateHistoryTemplate.id)
              .sort((a, b) => new Date(a.date) - new Date(b.date))
            setTemplateHistoryTemplate(null)
            setProgressModal({ exerciseName: name, workouts: list })
          }}
        />
      )}

      {/* Редактирование тренировки */}
      {editingWorkout && (
        <WorkoutForm
          title="Редактировать тренировку"
          lastWorkout={null}
          prefill={editingWorkout}
          isEdit={true}
          onSave={handleEditWorkout}
          onCancel={() => setEditingWorkout(null)}
          isTemplate={false}
        />
      )}

      {/* Создать тренировку */}
      {modal === 'create' && (
        <WorkoutForm
          title="Новая тренировка"
          lastWorkout={workouts[0] || null}
          prefill={selectedTemplate}
          isEdit={false}
          onSave={handleAddWorkout}
          onCancel={() => { setModal(null); setSelectedTemplate(null) }}
          isTemplate={false}
        />
      )}

      {modal === 'templates' && (
        <TemplatesModal
          templates={templates}
          workouts={workouts}
          onSelect={t => openTemplateForWorkout(t)}
          onHistory={t => { setModal(null); setTemplateHistoryTemplate(t) }}
          onDelete={id => setDeleteConfirm({ type: 'template', id })}
          onCreateNew={() => setModal('newTemplate')}
          onClose={() => setModal(null)}
        />
      )}

      {modal === 'newTemplate' && (
        <WorkoutForm
          title="Новый шаблон тренировки"
          lastWorkout={null}
          prefill={null}
          isEdit={false}
          onSave={handleAddTemplate}
          onCancel={() => setModal(null)}
          isTemplate={true}
        />
      )}

      {deleteConfirm && (
        <DeleteConfirmModal
          type={deleteConfirm.type}
          onCancel={() => setDeleteConfirm(null)}
          onConfirm={handleDeleteConfirmed}
        />
      )}
    </div>
  )
}

function WorkoutCard({ workout, onClick }) {
  const formattedDate = new Date(workout.date).toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'long', year: 'numeric'
  })
  const hasNotes = Boolean(workout.notes && String(workout.notes).trim())
  return (
    <div className="workout-card" onClick={onClick}>
      <div className="workout-card-main">
        <span className="workout-date">{formattedDate}</span>
        <div className="workout-card-badges">
          {workout.templateName && (
            <span className="workout-template-pill" title="Создано из шаблона">{workout.templateName}</span>
          )}
          {hasNotes && (
            <span className="workout-notes-pill" title="Есть заметка">📝</span>
          )}
        </div>
      </div>
      <span className="workout-exercise-count">{workout.exercises.length} упр. →</span>
    </div>
  )
}

function WorkoutModal({ workout, onClose, onDelete, onEdit, onExerciseClick }) {
  const formattedDate = new Date(workout.date).toLocaleDateString('ru-RU', {
    day: 'numeric', month: 'long', year: 'numeric'
  })
  function handleOverlayClick(e) {
    if (e.target === e.currentTarget) onClose()
  }
  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-header-title-wrap">
            <h2>{formattedDate}</h2>
            {workout.templateName && (
              <p className="modal-template-sub">Шаблон: {workout.templateName}</p>
            )}
          </div>
          <div className="modal-header-actions">
            <button className="btn-edit" onClick={onEdit} title="Редактировать">✏️</button>
            <button className="btn-delete" onClick={onDelete} title="Удалить">🗑</button>
            <button className="btn-ghost" onClick={onClose}>✕</button>
          </div>
        </div>
        <div className="modal-body">
          {workout.notes && String(workout.notes).trim() && (
            <div className="workout-notes-block">
              <p className="workout-notes-label">Заметка</p>
              <p className="workout-notes-text">{String(workout.notes).trim()}</p>
            </div>
          )}
          {workout.exercises.map((exercise, exIndex) => (
            <div key={exIndex} className="modal-exercise">
            <h3
               className="modal-exercise-name clickable"
               onClick={() => onExerciseClick(exercise.name)}
               title="Нажми чтобы увидеть прогресс"
              >
               {exercise.name} <span className="progress-hint">📈</span>
            </h3>
              <div className="modal-sets-header">
                <span>Сет</span><span>Вес</span><span>Повт.</span>
              </div>
              {exercise.sets.map((set, setIndex) => (
                <div key={setIndex} className="modal-set-row">
                  <span className="set-num">{setIndex + 1}</span>
                  <span>{set.weight ? `${set.weight} кг` : '—'}</span>
                  <span>{set.reps ? `${set.reps} ×` : '—'}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function TemplatesModal({ templates, workouts, onSelect, onHistory, onDelete, onCreateNew, onClose }) {
  function handleOverlayClick(e) {
    if (e.target === e.currentTarget) onClose()
  }
  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal-card">
        <div className="modal-header">
          <h2>Шаблоны тренировок</h2>
          <button className="btn-ghost" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {templates.length === 0 ? (
            <div className="empty-templates">
              <p>У Вас нет готовых шаблонов тренировки</p>
              <button className="btn-primary" onClick={onCreateNew}>+ Создать новый шаблон</button>
            </div>
          ) : (
            <div className="templates-grid">
              {templates.map(t => {
                const sessionCount = workouts.filter(w => w.templateId === t.id).length
                return (
                  <div key={t.id} className="template-tile">
                    <button className="template-tile-body" onClick={() => { onSelect(t); onClose() }}>
                      <span className="template-name">{t.name}</span>
                      <span className="template-meta">{t.exercises.length} упр. · {sessionCount} трен.</span>
                    </button>
                    <button
                      type="button"
                      className="btn-outline tile-history"
                      onClick={e => { e.stopPropagation(); onHistory(t) }}
                      title="История по этому шаблону"
                    >
                      📊
                    </button>
                    <button className="btn-delete tile-delete" onClick={() => onDelete(t.id)} title="Удалить">🗑</button>
                  </div>
                )
              })}
              <button className="template-tile-new" onClick={onCreateNew}>+ Новый шаблон</button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function TemplateHistoryModal({ template, workouts, onClose, onOpenWorkout, onExerciseProgress }) {
  function handleOverlayClick(e) {
    if (e.target === e.currentTarget) onClose()
  }
  const sessions = workouts
    .filter(w => w.templateId === template.id)
    .sort((a, b) => new Date(b.date) - new Date(a.date))

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal-card">
        <div className="modal-header">
          <div className="modal-header-title-wrap">
            <h2>История: {template.name}</h2>
            <p className="modal-template-sub">Тренировок по шаблону: {sessions.length}</p>
          </div>
          <button className="btn-ghost" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body template-history-body">
          <p className="progress-label">Упражнения шаблона — график только по тренировкам, созданным из этого шаблона</p>
          <div className="template-history-exercises">
            {template.exercises.map((ex, i) => (
              <button
                key={i}
                type="button"
                className="btn-secondary template-history-ex-btn"
                onClick={() => onExerciseProgress(ex.name)}
              >
                📈 {ex.name}
              </button>
            ))}
          </div>
          {sessions.length === 0 ? (
            <p className="empty-state" style={{ marginTop: 12 }}>Пока нет записей с привязкой к этому шаблону</p>
          ) : (
            <ul className="template-history-list">
              {sessions.map(w => (
                <li key={w.id}>
                  <button type="button" className="template-history-row" onClick={() => onOpenWorkout(w)}>
                    <span>{new Date(w.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                    <span className="template-history-meta">{w.exercises.length} упр. →</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}

function WorkoutForm({ title, lastWorkout, prefill, isEdit, onSave, onCancel, isTemplate }) {
  const today = new Date().toISOString().split('T')[0]

  // При редактировании берём дату из существующей тренировки
  const [date, setDate] = useState(
    isEdit && prefill?.date ? prefill.date : today
  )
  const [templateName, setTemplateName] = useState(prefill?.name || '')
  const [notes, setNotes] = useState(
    !isTemplate && isEdit && prefill?.notes != null ? String(prefill.notes) : ''
  )
  const [exercises, setExercises] = useState(
    prefill?.exercises
      ? prefill.exercises.map(ex => ({
          name: ex.name,
          sets: ex.sets.map(s => ({ weight: s.weight, reps: s.reps }))
        }))
      : [{ name: '', sets: [{ weight: '', reps: '' }] }]
  )

  function copyFromLast() {
    if (!lastWorkout) return
    setExercises(lastWorkout.exercises.map(ex => ({
      name: ex.name,
      sets: ex.sets.map(s => ({ weight: s.weight, reps: s.reps }))
    })))
    setNotes(lastWorkout.notes != null ? String(lastWorkout.notes) : '')
  }

  function updateExerciseName(i, v) {
    const u = [...exercises]; u[i] = { ...u[i], name: v }; setExercises(u)
  }
  function updateSet(ei, si, field, v) {
    const u = exercises.map((ex, i) =>
      i !== ei ? ex : {
        ...ex,
        sets: ex.sets.map((s, j) => j !== si ? s : { ...s, [field]: v })
      }
    )
    setExercises(u)
  }
  function addSet(ei) {
    const u = exercises.map((ex, i) =>
      i !== ei ? ex : { ...ex, sets: [...ex.sets, { weight: '', reps: '' }] }
    )
    setExercises(u)
  }
  function removeSet(ei, si) {
    const u = exercises.map((ex, i) =>
      i !== ei ? ex : { ...ex, sets: ex.sets.filter((_, j) => j !== si) }
    )
    setExercises(u)
  }
  function addExercise() {
    setExercises([...exercises, { name: '', sets: [{ weight: '', reps: '' }] }])
  }
  function removeExercise(i) {
    setExercises(exercises.filter((_, idx) => idx !== i))
  }

  function handleSubmit() {
    if (exercises.every(ex => !ex.name.trim())) {
      alert('Добавь хотя бы одно упражнение'); return
    }
    if (isTemplate && !templateName.trim()) {
      alert('Введи название шаблона'); return
    }
    const trimmedExercises = exercises
      .filter(ex => ex.name.trim())
      .map(ex => ({
        name: ex.name.trim(),
        sets: ex.sets.map(s => ({ weight: s.weight, reps: s.reps }))
      }))
    const payload = {
      // При редактировании сохраняем оригинальный id
      id: isEdit ? prefill.id : Date.now(),
      exercises: trimmedExercises,
      ...(isTemplate ? { name: templateName.trim() } : { date, notes: notes.trim() }),
      ...(!isTemplate && !isEdit && prefill?.id
        ? { templateId: prefill.id, templateName: prefill.name }
        : {}),
      ...(!isTemplate && isEdit && prefill?.templateId != null
        ? { templateId: prefill.templateId, templateName: prefill.templateName }
        : {})
    }
    onSave(payload)
  }

  return (
    <div className="form-overlay">
      <div className="form-card">
        <div className="form-header">
          <h2>{title}</h2>
          <button className="btn-ghost" onClick={onCancel}>✕</button>
        </div>

        {isTemplate ? (
          <div className="form-field">
            <label>Название шаблона</label>
            <input
              type="text"
              placeholder="Например: День ног"
              value={templateName}
              onChange={e => setTemplateName(e.target.value)}
            />
          </div>
        ) : (
          <div className="form-field">
            <label>Дата</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
        )}

        {!isTemplate && (
          <div className="form-field">
            <label>Заметка к тренировке</label>
            <textarea
              className="form-textarea"
              placeholder="Самочувствие, сон, что смущало в технике, планы на следующий раз…"
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={4}
            />
          </div>
        )}

        {!isTemplate && !isEdit && lastWorkout && (
          <button className="btn-secondary" onClick={copyFromLast}>
            ↩ Скопировать с прошлой тренировки
          </button>
        )}

        <div className="exercises-section">
          {exercises.map((exercise, exIndex) => (
            <div key={exIndex} className="exercise-block">
              <div className="exercise-block-header">
                <input
                  className="input-exercise-name"
                  placeholder="Название упражнения"
                  value={exercise.name}
                  onChange={e => updateExerciseName(exIndex, e.target.value)}
                />
                <button className="btn-ghost" onClick={() => removeExercise(exIndex)}>✕</button>
              </div>
              <div className="sets-header">
                <span>Сет</span><span>Вес (кг)</span><span>Повт.</span><span></span>
              </div>
              {exercise.sets.map((set, setIndex) => (
                <div key={setIndex} className="set-row">
                  <span className="set-number">{setIndex + 1}</span>
                  <input type="number" placeholder="0" value={set.weight}
                    onChange={e => updateSet(exIndex, setIndex, 'weight', e.target.value)} />
                  <input type="number" placeholder="0" value={set.reps}
                    onChange={e => updateSet(exIndex, setIndex, 'reps', e.target.value)} />
                  <button className="btn-ghost small" onClick={() => removeSet(exIndex, setIndex)}>✕</button>
                </div>
              ))}
              <button className="btn-add-set" onClick={() => addSet(exIndex)}>+ Сет</button>
            </div>
          ))}
        </div>

        <button className="btn-secondary" onClick={addExercise}>+ Упражнение</button>

        <div className="form-actions">
          <button className="btn-ghost" onClick={onCancel}>Отмена</button>
          <button className="btn-primary" onClick={handleSubmit}>Сохранить</button>
        </div>
      </div>
    </div>
  )
}

function DeleteConfirmModal({ type, onCancel, onConfirm }) {
  const label = type === 'workout' ? 'тренировку' : 'шаблон'
  return (
    <div className="modal-overlay">
      <div className="confirm-card">
        <p className="confirm-text">Вы действительно хотите удалить {label}?</p>
        <div className="confirm-actions">
          <button className="btn-ghost" onClick={onCancel}>Отмена</button>
          <button className="btn-danger" onClick={onConfirm}>Подтвердить</button>
        </div>
      </div>
    </div>
  )
}

function ProgressModal({ exerciseName, workouts, onClose }) {
  const [metric, setMetric] = useState('topWeight')
  const needle = normalizeExerciseName(exerciseName)

  const data = workouts
    .filter(w => w.exercises.some(ex => normalizeExerciseName(ex.name) === needle))
    .map(w => {
      const exercise = w.exercises.find(ex => normalizeExerciseName(ex.name) === needle)
      const parsedSets = exercise.sets.map(s => ({
        weight: parseFloat(s.weight) || 0,
        reps: parseFloat(s.reps) || 0
      }))

      const volume = exercise.sets.reduce((sum, s) => {
        const weight = parseFloat(s.weight) || 0
        const reps   = parseFloat(s.reps)   || 0
        return sum + weight * reps
      }, 0)

      const topWeight = parsedSets.reduce((max, s) => Math.max(max, s.weight), 0)
      const e1rm = parsedSets.reduce((max, s) => {
        if (!s.weight || !s.reps) return max
        const estimate = s.weight * (1 + s.reps / 30)
        return Math.max(max, estimate)
      }, 0)

      return {
        date: new Date(w.date).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }),
        topWeight: Number(topWeight.toFixed(1)),
        e1rm: Number(e1rm.toFixed(1)),
        volume: Math.round(volume)
      }
    })
    .reverse()

  const metricConfig = {
    topWeight: { label: 'Вес (лучший сет)', chartName: 'Вес', unit: 'кг', precision: 1 },
    e1rm: { label: 'Сила (e1RM)', chartName: 'e1RM', unit: 'кг', precision: 1 },
    volume: { label: 'Объём (кг × повт.)', chartName: 'Объём', unit: '', precision: 0 }
  }

  const currentConfig = metricConfig[metric]
  const latestValue = data.length > 0 ? data[data.length - 1][metric] : 0
  const previousValue = data.length > 1 ? data[data.length - 2][metric] : null
  const bestValue = data.length > 0 ? Math.max(...data.map(d => d[metric])) : 0
  const delta = previousValue === null ? null : latestValue - previousValue

  function formatMetricValue(value, key = metric) {
    const config = metricConfig[key]
    if (value === null || value === undefined) return '—'
    const formatted = config.precision === 0 ? Math.round(value).toString() : value.toFixed(config.precision)
    return config.unit ? `${formatted} ${config.unit}` : formatted
  }

  function handleOverlayClick(e) {
    if (e.target === e.currentTarget) onClose()
  }

  return (
    <div className="modal-overlay" onClick={handleOverlayClick}>
      <div className="modal-card">
        <div className="modal-header">
          <h2>{exerciseName}</h2>
          <button className="btn-ghost" onClick={onClose}>✕</button>
        </div>
        <div className="modal-body">
          {data.length < 2 ? (
            <p className="empty-state" style={{ marginTop: 20 }}>
              Нужно минимум 2 тренировки с этим упражнением для создания графика
            </p>
          ) : (
            <>
              <div className="progress-metric-switch">
                <button
                  className={`progress-metric-btn ${metric === 'topWeight' ? 'active' : ''}`}
                  onClick={() => setMetric('topWeight')}
                >
                  Вес
                </button>
                <button
                  className={`progress-metric-btn ${metric === 'e1rm' ? 'active' : ''}`}
                  onClick={() => setMetric('e1rm')}
                >
                  e1RM
                </button>
                <button
                  className={`progress-metric-btn ${metric === 'volume' ? 'active' : ''}`}
                  onClick={() => setMetric('volume')}
                >
                  Объём
                </button>
              </div>

              <p className="progress-label">{currentConfig.label} по тренировкам</p>

              <div className="progress-stats">
                <span className="progress-stat">Текущий: {formatMetricValue(latestValue)}</span>
                <span className="progress-stat">Лучший: {formatMetricValue(bestValue)}</span>
                <span className="progress-stat">
                  Изм. к прошлой: {delta === null ? '—' : `${delta >= 0 ? '+' : ''}${formatMetricValue(delta)}`}
                </span>
              </div>

              <ResponsiveContainer width="100%" height={220}>
                <LineChart data={data}>
                  <XAxis dataKey="date" stroke="#555" tick={{ fontSize: 12 }} />
                  <YAxis stroke="#555" tick={{ fontSize: 12 }} />
                  <Tooltip
                    formatter={(value) => formatMetricValue(value, metric)}
                    contentStyle={{ background: '#1e1e1e', border: '1px solid #333', borderRadius: 8 }}
                    labelStyle={{ color: '#aaa' }}
                    itemStyle={{ color: '#6c63ff' }}
                  />
                  <Line
                    type="monotone"
                    dataKey={metric}
                    stroke="#6c63ff"
                    strokeWidth={2}
                    dot={{ fill: '#6c63ff', r: 4 }}
                    activeDot={{ r: 6 }}
                    name={currentConfig.chartName}
                  />
                </LineChart>
              </ResponsiveContainer>
            </>
          )}
        </div>
      </div>
    </div>
  )
}