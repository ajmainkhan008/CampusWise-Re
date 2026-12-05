
import api from './api'

export const connectGmail = async () => {
  const response = await api.get('/integrations/gmail/connect/')

  const authorizationUrl = response.data.authorization_url

  if (!authorizationUrl) {
    throw new Error('Google authorization URL was not returned.')
  }

  window.location.href = authorizationUrl
}
