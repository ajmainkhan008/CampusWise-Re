
import axios from 'axios'

const BASE_URL = 'http://127.0.0.1:8000/api'

const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
})

// Attach the current access token to every request.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access')

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  // Handle audio uploads and other FormData requests.
  if (config.data instanceof FormData) {
    config.headers['Content-Type'] = undefined
  }

  return config
})

// Automatically refresh an expired access token.
api.interceptors.response.use(
  (response) => response,

  async (error) => {
    const originalRequest = error.config
    const requestUrl = originalRequest?.url || ''

    // Never refresh or redirect after a failed login.
    if (
      requestUrl.includes('/auth/login/') ||
      requestUrl.includes('/auth/register/')
    ) {
      return Promise.reject(error)
    }

    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !requestUrl.includes('/auth/token/refresh/')
    ) {
      originalRequest._retry = true

      const refreshToken = localStorage.getItem('refresh')

      if (!refreshToken) {
        localStorage.removeItem('access')
        localStorage.removeItem('refresh')
        localStorage.removeItem('student_id')

        return Promise.reject(error)
      }

      try {
        const response = await axios.post(
          `${BASE_URL}/auth/token/refresh/`,
          { refresh: refreshToken },
          {
            headers: {
              'Content-Type': 'application/json',
            },
          }
        )

        const newAccessToken = response.data.access

        localStorage.setItem('access', newAccessToken)

        if (response.data.refresh) {
          localStorage.setItem('refresh', response.data.refresh)
        }

        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`

        return api(originalRequest)

      } catch (refreshError) {
        localStorage.removeItem('access')
        localStorage.removeItem('refresh')
        localStorage.removeItem('student_id')

        return Promise.reject(refreshError)
      }
    }

    return Promise.reject(error)
  }
)

export default api
