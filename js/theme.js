export function initTheme() {
    const savedTheme = localStorage.getItem('theme')
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-mode')
        updateThemeIcon()
    } else if (savedTheme === 'light') {
        document.body.classList.remove('dark-mode')
        updateThemeIcon()
    } else if (globalThis.matchMedia('(prefers-color-scheme: dark)').matches) {
        document.body.classList.add('dark-mode')
        updateThemeIcon()
    }
    
    const themeToggle = document.getElementById('theme-toggle')
    if (themeToggle) {
        themeToggle.addEventListener('click', toggleTheme)
    }
}

function toggleTheme() {
    document.body.classList.toggle('dark-mode')
    const isDark = document.body.classList.contains('dark-mode')
    localStorage.setItem('theme', isDark ? 'dark' : 'light')
    updateThemeIcon()
}

function updateThemeIcon() {
    const themeIcon = document.querySelector('.theme-icon')
    if (!themeIcon) return
    
    const isDark = document.body.classList.contains('dark-mode')
    themeIcon.textContent = isDark ? '☀️' : '🌙'
}

export function initPullToRefresh(onRefresh) {
    let startY = 0
    let currentY = 0
    let isPulling = false
    
    const pullThreshold = 80
    let pullIndicator = null
    
    function createPullIndicator() {
        if (pullIndicator) return
        
        pullIndicator = document.createElement('div')
        pullIndicator.id = 'pull-to-refresh'
        pullIndicator.innerHTML = '<div class="pull-spinner"></div><p>Pull to refresh</p>'
        document.body.prepend(pullIndicator)
    }
    
    function removePullIndicator() {
        if (pullIndicator) {
            pullIndicator.remove()
            pullIndicator = null
        }
    }
    
    document.addEventListener('touchstart', (e) => {
        if (globalThis.scrollY === 0) {
            startY = e.touches[0].clientY
            isPulling = true
        }
    }, { passive: true })
    
    document.addEventListener('touchmove', (e) => {
        if (!isPulling) return
        
        currentY = e.touches[0].clientY
        const pullDistance = currentY - startY
        
        if (pullDistance > 0 && pullDistance < pullThreshold) {
            createPullIndicator()
            if (pullIndicator) {
                pullIndicator.style.transform = `translateY(${pullDistance - 50}px)`
                pullIndicator.style.opacity = pullDistance / pullThreshold
            }
        } else if (pullDistance >= pullThreshold) {
            if (pullIndicator) {
                pullIndicator.classList.add('ready')
                pullIndicator.querySelector('p').textContent = 'Release to refresh'
            }
        }
    }, { passive: true })
    
    document.addEventListener('touchend', async () => {
        if (!isPulling) return
        
        const pullDistance = currentY - startY
        
        if (pullDistance >= pullThreshold && pullIndicator) {
            pullIndicator.classList.add('refreshing')
            pullIndicator.querySelector('p').textContent = 'Refreshing...'
            
            if (onRefresh) await onRefresh()
            
            setTimeout(() => {
                removePullIndicator()
            }, 500)
        } else {
            removePullIndicator()
        }
        
        isPulling = false
        startY = 0
        currentY = 0
    }, { passive: true })
}
