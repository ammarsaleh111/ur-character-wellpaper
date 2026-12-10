let connection

function database() {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open('ur-character', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('studio')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return connection
}

export async function readStudio() {
  const db = await database()
  return new Promise((resolve, reject) => {
    const request = db.transaction('studio').objectStore('studio').get('space-project')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveStudio(data) {
  const db = await database()
  return new Promise((resolve, reject) => {
    const transaction = db.transaction('studio', 'readwrite')
    transaction.objectStore('studio').put(data, 'space-project')
    transaction.oncomplete = resolve
    transaction.onabort = () => reject(transaction.error)
  })
}
