import './App.css'
import Signup from './components/Signup'
import { Route, Routes } from 'react-router-dom'
import LogIn from './components/LogIn'
import Dashboard from './components/Dashboard'
import Profile from './components/profile'
import AdminPortal from './AdminPortal'
import MemoManagement from './components/Dashboardcomponent/MemoManagement'
import HelmetViolationDetector from './components/Dashboardcomponent/helmet'
import AccidentDetector from './components/Dashboardcomponent/accident'
import AccidentDetails from './components/Dashboardcomponent/acce_details'
import RedLightViolation from './components/Dashboardcomponent/redlight'
import UploadVideo from './components/Dashboardcomponent/traffic_signal'
import EmergencyResponse from './components/Dashboardcomponent/emergency_response'

function App() {
  return (
    <>
        <Routes>
            <Route path="/" element={<AdminPortal />} />
          <Route path="/signup" element={<Signup />} />
          <Route path="/logIn" element={<LogIn />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path='/profile' element={<Profile  />} />
                    <Route path='/memomanag' element={<  MemoManagement/>} />
                    <Route path='/helmet' element={<  HelmetViolationDetector/>} />
                    <Route path='/accident-reports' element={<  AccidentDetector/>} />
                    <Route path='/acc-reports' element={<  AccidentDetails/>} />
                                        <Route path='/red' element={<  RedLightViolation/>} />
                      <Route path='/traffic-signal' element={<  UploadVideo/>} />
                      <Route path='/emergency' element={<  EmergencyResponse/>} />

        </Routes>
    </>
  )
}

export default App
