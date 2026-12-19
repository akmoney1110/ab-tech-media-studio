import axios from 'axios'

let accessToken = null

export function setAccessToken(token) {
  accessToken = token || null
}

const api = axios.create({
  baseURL: '/api/media/',
  timeout: 30000,
})

api.interceptors.request.use(config => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  return config
})

export const mediaAPI = {
  health: () => api.get('health/'),
  assets: () => api.get('assets/'),
  exports: () => api.get('exports/'),
  downloads: () => api.get('downloads/'),

  inspect: data => api.post('inspect/', data),
  download: data => api.post('downloads/', data),
  downloadStatus: id => api.get(`downloads/${id}/`),
  process: data => api.post('process/', data),

  upload: (file, authorized, onProgress) => {
    const data = new FormData()

    data.append('file', file)
    data.append('authorized', String(authorized))

    return api.post('assets/upload/', data, {
      timeout: 600000,
      onUploadProgress: event => {
        if (event.total && onProgress) {
          onProgress(
            Math.round(event.loaded / event.total * 100)
          )
        }
      },
    })
  },

  exportStatus: id => api.get(`exports/${id}/`),

  file: path => {
    if (!/^\/api\/media\/(?:assets|exports)\/[a-f0-9-]+\/file\/$/i.test(path)) {
      throw new Error('Invalid media file path.')
    }

    return api.get(path.replace('/api/media/', ''), {
      responseType: 'blob',
      timeout: 600000,
    }).then(response => {
      if (!(response.data instanceof Blob)) {
        throw new Error('Invalid media download response.')
      }

      if (!response.data.size) {
        throw new Error('The downloaded media file is empty.')
      }

      const contentType = String(
        response.headers['content-type'] || ''
      ).split(';')[0].trim()

      if (
        contentType.startsWith('text/') ||
        contentType.includes('json')
      ) {
        throw new Error('The server did not return a media file.')
      }

      if (
        contentType &&
        response.data.type !== contentType
      ) {
        response.data = new Blob(
          [response.data],
          { type: contentType }
        )
      }

      return response
    })
  },
}

export default api


// PROFESSIONAL_EDITOR_API_V1

export const editorAPI = {
    streamTicket: (id) =>
        api.post(`assets/${id}/stream-ticket/`),

    projects: () =>
        api.get("projects/"),

    project: (id) =>
        api.get(`projects/${id}/`),

    createProject: (data) =>
        api.post("projects/", data),

    saveProject: (id, data) =>
        api.patch(`projects/${id}/`, data),

    duplicateProject: (id) =>
        api.post(`projects/${id}/duplicate/`),

    render: (data) =>
        api.post("editor/render/", data),
};

// Creative graphic upload
export function uploadGraphic(file) {
    const data = new FormData();
    data.append("file", file);
    return api.post("graphics/upload/", data);
}

export function uploadStudioAudio(file) {
    const data = new FormData();
    data.append("file", file);
    return api.post("audio/upload/", data);
}


// PROFESSIONAL_IMAGE_API_V1

export const imageAPI = {

    capabilities: () =>
        api.get("images/capabilities/"),

    preview: (data, signal) =>
        api.post("images/preview/", data, {
            responseType: "blob",
            timeout: 120000,
            signal,
        }),

    edit: data =>
        api.post("images/edit/", data, {
            timeout: 120000,
        }),

    upload: file => {
        const data = new FormData();
        data.append("file", file);
        return api.post("graphics/upload/", data);
    },
};

// INTELLIGENT_IMAGE_CLIENT_V1

export const intelligentImageAPI = {
    process: data =>
        api.post("images/intelligent/", data, {
            timeout: 330000,
        }),
};


// ACADEMY_PRODUCTION_CLIENT_V1

export const academyProductionAPI = {

    curriculum: () =>
        api.get("academy/curriculum/"),

    children: (resource, id) =>
        api.get(
            `academy/curriculum/${resource}/${id}/`
        ),

    projects: (params={}) =>
        api.get("academy/productions/", {params}),

    create: data =>
        api.post("academy/productions/", data),

    project: id =>
        api.get(`academy/productions/${id}/`),

    save: (id, data) =>
        api.patch(
            `academy/productions/${id}/`,
            data
        ),
};


// ACADEMY_BACKGROUND_CLIENT_V1

export const academyJobAPI = {

    capabilities: () =>
        api.get("academy/intelligence/"),

    jobs: projectId =>
        api.get(
            `academy/productions/${projectId}/jobs/`
        ),

    create: (projectId, data) =>
        api.post(
            `academy/productions/${projectId}/jobs/`,
            data
        ),

    detail: jobId =>
        api.get(`academy/jobs/${jobId}/`),

    cancel: jobId =>
        api.post(
            `academy/jobs/${jobId}/cancel/`
        ),
};


// EDUCATIONAL_DOCUMENT_CLIENT_V1

export const documentAPI = {

    list: projectId =>
        api.get(
            `academy/productions/${projectId}/documents/`
        ),

    create: (projectId, data) =>
        api.post(
            `academy/productions/${projectId}/documents/`,
            data
        ),

    detail: id =>
        api.get(`academy/documents/${id}/`),

    save: (id, data) =>
        api.patch(
            `academy/documents/${id}/`,
            data
        ),

    versions: id =>
        api.get(
            `academy/documents/${id}/versions/`
        ),

    illustration: (id, index) =>
        api.get(
            `academy/documents/${id}/illustrations/${index}/`,
            {responseType:"blob"}
        ),

    exports: id =>
        api.get(
            `academy/documents/${id}/exports/`
        ),

    render: (id, revision) =>
        api.post(
            `academy/documents/${id}/exports/`,
            {expected_revision:revision},
            {timeout:180000}
        ),

    file: id =>
        api.get(
            `academy/document-exports/${id}/file/`,
            {
                responseType:"blob",
                timeout:180000
            }
        ),
};

// AUTOMATIC_TEXTBOOK_CLIENT_V1

export const textbookProductionAPI = {

    jobs: projectId =>
        api.get(
            `academy/productions/${projectId}/textbook-jobs/`
        ),

    create: (projectId,data) =>
        api.post(
            `academy/productions/${projectId}/textbook-jobs/`,
            data
        ),
};


// CENTRAL_DOCUMENT_LIBRARY_CLIENT_V1

export const educationalLibraryAPI = {

    list: (params={}) =>
        api.get(
            "academy/document-library/",
            {params}
        ),
};

// EDUCATIONAL_PRESENTATION_CLIENT_V1
export const presentationAPI = {

  list: (documentId) =>
    api.get(
      `academy/documents/${documentId}/presentations/`
    ),

  generate: (documentId, revision) =>
    api.post(
      `academy/documents/${documentId}/presentations/`,
      { expected_revision: revision },
      { timeout: 180000 }
    ),

  download: (id) =>
    api.get(
      `academy/presentations/${id}/file/`,
      {
        responseType: "blob",
        timeout: 180000
      }
    ),
};


// EDUCATIONAL_BATCH_CLIENT_V1
export const batchAPI = {
  list: () => api.get("academy/batches/"),

  create: (data) =>
    api.post("academy/batches/", data),

  detail: (id) =>
    api.get(`academy/batches/${id}/`),

  cancel: (id) =>
    api.post(`academy/batches/${id}/cancel/`),
};


// PUBLICATION_MANAGEMENT_CLIENT_V1
export const publicationAPI = {

  detail: (documentId) =>
    api.get(
      `academy/documents/${documentId}/publication/`
    ),

  publish: (documentId, data) =>
    api.post(
      `academy/documents/${documentId}/publication/`,
      data,
      { timeout: 180000 }
    ),
};


// STUDIO_SESSION_CLIENT_V1

let studioCSRFToken = null;

api.defaults.withCredentials = true;

api.interceptors.request.use(config => {

  const method = String(
    config.method || "get"
  ).toLowerCase();

  if (
    studioCSRFToken &&
    !["get", "head", "options"].includes(method)
  ) {

    config.headers["X-CSRFToken"] = studioCSRFToken;

  }

  return config;

});

export const studioAuthAPI = {

  csrf: async () => {

    const response = await api.get("auth/csrf/");

    studioCSRFToken = response.data.csrf_token;

    return studioCSRFToken;

  },

  login: async (email, password) => {

    setAccessToken(null);

    await studioAuthAPI.csrf();

    return api.post("auth/login/", {
      email,
      password
    });

  },

  session: async () => {

    const response = await api.get("auth/session/");

    await studioAuthAPI.csrf();

    return response;

  },

  logout: async () => {

    await studioAuthAPI.csrf();

    const response = await api.post("auth/logout/", {});

    studioCSRFToken = null;

    setAccessToken(null);

    return response;

  }

};
