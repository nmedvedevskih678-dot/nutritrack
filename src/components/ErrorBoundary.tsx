import { Component, type ErrorInfo, type ReactNode } from 'react'

interface Props {
  children: ReactNode
}

interface State {
  failed: boolean
}

export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false }

  static getDerivedStateFromError(): State {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('NutriTrack runtime error', error, info)
  }

  render() {
    if (!this.state.failed) return this.props.children

    return (
      <div className="error-screen">
        <div className="error-card" role="alert">
          <p className="eyebrow">NutriTrack</p>
          <h1>Экран не загрузился</h1>
          <p>
            Записи сохранены на устройстве. Перезагрузите приложение. Если ошибка повторяется,
            откройте его один раз с интернетом, чтобы обновить офлайн-кэш.
          </p>
          <button type="button" className="button primary" onClick={() => window.location.reload()}>
            Перезагрузить
          </button>
        </div>
      </div>
    )
  }
}
