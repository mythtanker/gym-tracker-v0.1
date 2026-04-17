import { useState } from 'react'
import './App.css'
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts'

function save(key, data) { localStorage.setItem(key, JSON.stringify(data)) }
function load(key) {
  const data = localStorage.getItem(key)
  return data ? JSON.parse(data) : []
}

export default function App() {
  const [workouts, setWorkouts]   = useState(() => load('workouts'))
  const [templates, setTemplates] = useState(() => load('templates'))
  const [modal, setModal]         = useState(null)
  const [menuOpen, setMenuOpen]   = useState(false)
  const [selectedTemplate, setSelectedTemplate] = useState(null)
  const [selectedWorkout, setSelectedWorkout]   = useState(null)
  const [editingWorkout, setEditingWorkout]     = useState(null) // тренировка на редактирование
  const [deleteConfirm, setDeleteConfirm]       = useState(null)
  const [progressExercise, setProgressExercise] = useState(null)

  function handleAddWorkout(newWorkout) {
    const updated = [newWorkout, ...workouts]
    setWorkouts(updated)
    save('workouts', updated)
    setModal(null)
    setSelectedTemplate(null)
    setMenuOpen(false)
  }

  // Редактирование: находим тренировку по id и заменяем
  function handleEditWorkout(updatedWorkout) {
    const updated = workouts.map(w => w.id === updatedWorkout.id ? updatedWorkout : w)
    setWorkouts(updated)
    save('workouts', updated)
    setEditingWorkout(null)
    setSelectedWorkout(updatedWorkout) // возвращаемся в детальный вид с новыми данными
  }

  function handleAddTemplate(newTemplate) {
    const updated = [newTemplate, ...templates]
    setTemplates(updated)
    save('templates', updated)
    setModal(null)
    setMenuOpen(false)
  }

  function handleDeleteConfirmed() {
    if (!deleteConfirm) return
    if (deleteConfirm.type === 'workout') {
      const updated = workouts.filter(w => w.id !== deleteConfirm.id)
      setWorkouts(updated)
      save('workouts', updated)
      setSelectedWorkout(null)
    } else {
      const updated = templates.filter(t => t.id !== deleteConfirm.id)
      setTemplates(updated)
      save('templates', updated)
    }
    setDeleteConfirm(null)
  }

  function openTemplateForWorkout(template) {
    setSelectedTemplate(template)
    setModal('create')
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
            <button className="btn-outline" onClick={() => { setModal('templates'); setMenuOpen(false) }}>
              Шаблоны
            </button>
            <button className="btn-outline" onClick={() => { setModal('newTemplate'); setMenuOpen(false) }}>
              + Шаблон
            </button>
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
          workouts.map(workout => (
            <WorkoutCard
              key={workout.id}
              workout={workout}
              onClick={() => setSelectedWorkout(workout)}
            />
          ))
        )}
      </main>

      {/* Детальный вид */}
      {selectedWorkout && !editingWorkout && (
  <WorkoutModal
    workout={selectedWorkout}
    onClose={() => setSelectedWorkout(null)}
    onDelete={() => setDeleteConfirm({ type: 'workout', id: selectedWorkout.id })}
    onEdit={() => setEditingWorkout(selectedWorkout)}
    onExerciseClick={(name) => setProgressExercise(name)}
    />
      )}

    {progressExercise && (
  <ProgressModal
    exerciseName={progressExercise}
    workouts={workouts}
    onClose={() => setProgressExercise(null)}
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
          onSelect={t => openTemplateForWorkout(t)}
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
  return (
    <div className="workout-card" onClick={onClick}>
      <span className="workout-date">{formattedDate}</span>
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
          <h2>{formattedDate}</h2>
          <div className="modal-header-actions">
            <button className="btn-edit" onClick={onEdit} title="Редактировать">✏️</button>
            <button className="btn-delete" onClick={onDelete} title="Удалить">🗑</button>
            <button className="btn-ghost" onClick={onClose}>✕</button>
          </div>
        </div>
        <div className="modal-body">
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

function TemplatesModal({ templates, onSelect, onDelete, onCreateNew, onClose }) {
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
              {templates.map(t => (
                <div key={t.id} className="template-tile">
                  <button className="template-tile-body" onClick={() => { onSelect(t); onClose() }}>
                    <span className="template-name">{t.name}</span>
                    <span className="template-meta">{t.exercises.length} упр.</span>
                  </button>
                  <button className="btn-delete tile-delete" onClick={() => onDelete(t.id)} title="Удалить">🗑</button>
                </div>
              ))}
              <button className="template-tile-new" onClick={onCreateNew}>+ Новый шаблон</button>
            </div>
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
    const payload = {
      // При редактировании сохраняем оригинальный id
      id: isEdit ? prefill.id : Date.now(),
      exercises: exercises.filter(ex => ex.name.trim()),
      ...(isTemplate ? { name: templateName } : { date })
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

  const data = workouts
    .filter(w => w.exercises.some(ex => ex.name === exerciseName))
    .map(w => {
      const exercise = w.exercises.find(ex => ex.name === exerciseName)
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
              Нужно минимум 2 тренировки с этим упражнением для графика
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
