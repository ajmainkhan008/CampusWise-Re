
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../services/api'

function Profile() {
  const navigate = useNavigate()

  // =====================================
  // PROFILE STATE
  // =====================================

  const [profile, setProfile] = useState({
    first_name: '',
    last_name: '',
    student_id: '',
    email: '',
    department: '',
    batch: '',
    section: '',
    profile_image: null,
  })

  const [image, setImage] = useState(null)
  const [loading, setLoading] = useState(true)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  // =====================================
  // PASSWORD STATE
  // =====================================

  const [passwords, setPasswords] = useState({
    old_password: '',
    new_password: '',
    confirm_password: '',
  })

  const [passwordMessage, setPasswordMessage] = useState('')
  const [passwordError, setPasswordError] = useState('')

  // =====================================
  // FETCH PROFILE
  // =====================================

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const response = await api.get('/auth/me/')
        setProfile(response.data)
      } catch (err) {
        if (err.response?.status === 401) {
          navigate('/')
        } else {
          setError('Could not load profile.')
        }
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [navigate])

  // =====================================
  // PROFILE INPUT CHANGE
  // =====================================

  const handleChange = (e) => {
    setProfile({
      ...profile,
      [e.target.name]: e.target.value,
    })
  }

  // =====================================
  // SAVE PROFILE
  // =====================================

  const handleSave = async (e) => {
    e.preventDefault()
    setMessage('')
    setError('')

    try {
      const formData = new FormData()

      formData.append('first_name', profile.first_name)
      formData.append('last_name', profile.last_name)
      formData.append('department', profile.department)
      formData.append('batch', profile.batch)
      formData.append('section', profile.section)

      if (image) {
        formData.append('profile_image', image)
      }

      const response = await api.patch('/auth/me/', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      })

      setProfile(response.data)
      setImage(null)
      setMessage('Profile updated successfully!')
    } catch {
      setError('Could not update profile. Please try again.')
    }
  }

  // =====================================
  // CHANGE PASSWORD
  // =====================================

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    setPasswordMessage('')
    setPasswordError('')

    if (passwords.new_password !== passwords.confirm_password) {
      setPasswordError('New passwords do not match.')
      return
    }

    try {
      const response = await api.post('/auth/change-password/', {
        old_password: passwords.old_password,
        new_password: passwords.new_password,
      })

      setPasswordMessage(response.data.message)

      setPasswords({
        old_password: '',
        new_password: '',
        confirm_password: '',
      })
    } catch (err) {
      const errorData = err.response?.data

      setPasswordError(
        errorData?.error?.toString() || 'Could not change password.'
      )
    }
  }

  // =====================================
  // LOADING
  // =====================================

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <p className="text-base font-medium text-blue-700">
          Loading profile...
        </p>
      </div>
    )
  }

  // =====================================
  // PROFILE PAGE
  // =====================================

  return (
    <div className="min-h-screen bg-[#f5f8ff]">

      {/* =====================================
          CAMPUSWISE HEADER
      ===================================== */}

      <header className="w-full border-b border-blue-100 bg-white shadow-sm">

        <div className="mx-auto flex min-h-[76px] w-full max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">

          {/* LEFT: CAMPUSWISE BRANDING */}

          <div className="flex min-w-0 items-center gap-3">

            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-blue-950 via-blue-700 to-sky-400 text-sm font-black text-white shadow-lg shadow-blue-200">
              CW
            </div>

            <div className="min-w-0">

              <h2 className="m-0 text-lg font-extrabold tracking-tight text-blue-700 sm:text-xl">
                CampusWise
              </h2>

              <span className="block text-[10px] font-bold uppercase tracking-[0.15em] text-slate-500 sm:text-xs">
                Edit Profile
              </span>

            </div>

          </div>

          {/* RIGHT: BACK TO DASHBOARD */}

          <button
            type="button"
            onClick={() => navigate('/dashboard')}
            className="flex shrink-0 items-center justify-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2.5 text-xs font-bold text-blue-700 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400 hover:bg-blue-100 hover:shadow-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500 sm:px-5 sm:text-sm"
          >
            <span className="text-lg leading-none" aria-hidden="true">
              ←
            </span>

            <span>Back to Dashboard</span>
          </button>

        </div>

      </header>

      {/* =====================================
          MAIN PROFILE CONTENT
      ===================================== */}

      <main className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 sm:py-10">

        {/* PAGE INTRODUCTION */}

        <div className="mb-7">

          <span className="text-xs font-extrabold uppercase tracking-[0.16em] text-blue-600">
            ACCOUNT SETTINGS
          </span>

          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900">
            Edit Your Profile
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-slate-500">
            Manage your personal information, update your
            profile picture, and keep your account secure.
          </p>

        </div>

        {/* MAIN PROFILE CARD */}

        <div className="overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-xl shadow-blue-900/5">

          {/* CARD BANNER */}

          <div className="relative overflow-hidden bg-gradient-to-r from-blue-950 via-blue-700 to-sky-500 px-6 py-7 text-white sm:px-8">

            <div className="pointer-events-none absolute -right-10 -top-20 h-52 w-52 rounded-full border-[35px] border-white/10" />

            <div className="relative z-10">

              <span className="text-xs font-bold uppercase tracking-[0.15em] text-blue-100">
                PERSONAL INFORMATION
              </span>

              <h2 className="mt-2 text-2xl font-extrabold text-white">
                My Profile
              </h2>

              <p className="mt-2 text-sm text-blue-100">
                Keep your student details updated.
              </p>

            </div>

          </div>

          <div className="p-5 sm:p-8">

            {/* MESSAGES */}

            {error && (
              <p
                role="alert"
                className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
              >
                {error}
              </p>
            )}

            {message && (
              <p
                role="status"
                className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700"
              >
                {message}
              </p>
            )}

            {/* =====================================
                EDIT PROFILE FORM
            ===================================== */}

            <form onSubmit={handleSave} className="space-y-6">

              {/* PROFILE PICTURE */}

              <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-5">

                <label className="mb-4 block text-sm font-bold text-slate-800">
                  Profile Picture
                </label>

                <div className="flex flex-wrap items-center gap-5">

                  {image ? (
                    <img
                      src={URL.createObjectURL(image)}
                      alt="Selected profile"
                      className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-lg"
                    />
                  ) : profile.profile_image ? (
                    <img
                      src={profile.profile_image}
                      alt="Profile"
                      className="h-24 w-24 rounded-full border-4 border-white object-cover shadow-lg"
                    />
                  ) : (
                    <div className="flex h-24 w-24 items-center justify-center rounded-full bg-gradient-to-br from-blue-700 to-sky-400 text-3xl font-extrabold text-white shadow-lg">
                      {profile.first_name?.charAt(0)?.toUpperCase() || 'S'}
                    </div>
                  )}

                  <div className="min-w-0 flex-1">

                    <p className="mb-3 text-sm font-semibold text-slate-700">
                      Upload a profile photo
                    </p>

                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setImage(e.target.files[0] || null)}
                      className="block w-full max-w-sm text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-600 file:px-4 file:py-2.5 file:font-semibold file:text-white hover:file:bg-blue-700"
                    />

                  </div>

                </div>

              </div>

              {/* FORM FIELDS */}

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">

                {/* FIRST NAME */}

                <div>
                  <label
                    htmlFor="profile-first-name"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    First Name
                  </label>

                  <input
                    id="profile-first-name"
                    name="first_name"
                    value={profile.first_name ?? ''}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                {/* LAST NAME */}

                <div>
                  <label
                    htmlFor="profile-last-name"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Last Name
                  </label>

                  <input
                    id="profile-last-name"
                    name="last_name"
                    value={profile.last_name ?? ''}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                {/* STUDENT ID */}

                <div>
                  <label
                    htmlFor="profile-student-id"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Student ID
                  </label>

                  <input
                    id="profile-student-id"
                    value={profile.student_id ?? ''}
                    disabled
                    className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 p-3 text-sm text-slate-500"
                  />
                </div>

                {/* EMAIL */}

                <div>
                  <label
                    htmlFor="profile-email"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Email
                  </label>

                  <input
                    id="profile-email"
                    value={profile.email ?? ''}
                    disabled
                    className="w-full cursor-not-allowed rounded-xl border border-slate-200 bg-slate-100 p-3 text-sm text-slate-500"
                  />
                </div>

                {/* DEPARTMENT */}

                <div>
                  <label
                    htmlFor="profile-department"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Department
                  </label>

                  <input
                    id="profile-department"
                    name="department"
                    value={profile.department ?? ''}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                {/* BATCH */}

                <div>
                  <label
                    htmlFor="profile-batch"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Batch
                  </label>

                  <input
                    id="profile-batch"
                    name="batch"
                    value={profile.batch ?? ''}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

                {/* SECTION */}

                <div>
                  <label
                    htmlFor="profile-section"
                    className="mb-2 block text-sm font-semibold text-slate-700"
                  >
                    Section
                  </label>

                  <input
                    id="profile-section"
                    name="section"
                    value={profile.section ?? ''}
                    onChange={handleChange}
                    className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-800 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                  />
                </div>

              </div>

              {/* SAVE BUTTON */}

              <div className="flex justify-end border-t border-slate-100 pt-5">

                <button
                  type="submit"
                  className="w-full rounded-xl bg-gradient-to-r from-blue-700 to-sky-500 px-8 py-3 font-bold text-white shadow-lg shadow-blue-200 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl sm:w-auto"
                >
                  Save Changes
                </button>

              </div>

            </form>

          </div>

        </div>

        {/* =====================================
            CHANGE PASSWORD
        ===================================== */}

        <section className="mt-8 rounded-2xl border border-blue-100 bg-white p-5 shadow-xl shadow-blue-900/5 sm:p-8">

          <div className="mb-6">

            <span className="text-xs font-extrabold uppercase tracking-[0.15em] text-blue-600">
              ACCOUNT SECURITY
            </span>

            <h2 className="mt-2 text-xl font-extrabold text-slate-900">
              Change Password
            </h2>

            <p className="mt-2 text-sm text-slate-500">
              Update your password to keep your account secure.
            </p>

          </div>

          {passwordError && (
            <p
              role="alert"
              className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
            >
              {passwordError}
            </p>
          )}

          {passwordMessage && (
            <p
              role="status"
              className="mb-5 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700"
            >
              {passwordMessage}
            </p>
          )}

          <form onSubmit={handlePasswordChange} className="space-y-5">

            <div>
              <label
                htmlFor="profile-current-password"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Current Password
              </label>

              <input
                id="profile-current-password"
                type="password"
                placeholder="Enter your current password"
                value={passwords.old_password}
                onChange={(e) =>
                  setPasswords({
                    ...passwords,
                    old_password: e.target.value,
                  })
                }
                required
                className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="profile-new-password"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                New Password
              </label>

              <input
                id="profile-new-password"
                type="password"
                placeholder="Enter new password"
                value={passwords.new_password}
                onChange={(e) =>
                  setPasswords({
                    ...passwords,
                    new_password: e.target.value,
                  })
                }
                required
                className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="profile-confirm-password"
                className="mb-2 block text-sm font-semibold text-slate-700"
              >
                Confirm New Password
              </label>

              <input
                id="profile-confirm-password"
                type="password"
                placeholder="Confirm your new password"
                value={passwords.confirm_password}
                onChange={(e) =>
                  setPasswords({
                    ...passwords,
                    confirm_password: e.target.value,
                  })
                }
                required
                className="w-full rounded-xl border border-slate-200 p-3 text-sm outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div className="flex justify-end pt-2">

              <button
                type="submit"
                className="w-full rounded-xl bg-gradient-to-r from-blue-800 to-blue-600 px-8 py-3 font-bold text-white shadow-lg shadow-blue-200 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl sm:w-auto"
              >
                Update Password
              </button>

            </div>

          </form>

        </section>

        {/* FOOTER */}

        <footer className="mt-8 pb-4 text-center text-xs text-slate-400">
          © CampusWise · Your Smart University Companion
        </footer>

      </main>

    </div>
  )
}

export default Profile
