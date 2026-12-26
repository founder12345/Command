self.addEventListener('push',e=>{let text='Your calendar reminder';try{text=e.data.json().text||text}catch{}e.waitUntil(self.registration.showNotification('Command',{body:text,icon:'/icon.png'}))})
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(clients.openWindow('/'))})
