import { Navigate, Route, Routes } from 'react-router-dom'
import JoinPage from '../../pages/student/JoinPage'
import PlayPage from '../../pages/student/PlayPage'
import TeamsHost from './TeamsHost'

export default function TeamsStage() {
  return (
    <TeamsHost audience>
      <Routes>
        <Route path="/join" element={<JoinPage />} />
        <Route path="/join/:code" element={<JoinPage />} />
        <Route path="/play/:code" element={<PlayPage />} />
        <Route path="*" element={<Navigate to="/join" replace />} />
      </Routes>
    </TeamsHost>
  )
}
