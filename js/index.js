import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.39.0/+esm'
import { initMeals, loadMeals, handleAddMeal, handleSearch, handleSort, handleFilter, getUndoTimeouts, clearSortFilterTimeout, loadMoreMeals, hasMoreMeals } from './meals.js'
import { showToast } from './toast.js'
import { showModal } from './modal.js'
import { CONFIG, MESSAGES } from './constants.js'
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js'
import { initTheme, initPullToRefresh } from './theme.js'

let supabase = null

try {
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
} catch (error) {
    const errorDiv = document.createElement('div')
    errorDiv.style.cssText = 'text-align: center; padding: 40px; background: #fef2f2; border: 2px solid #ef4444; border-radius: 8px; margin: 20px;'
    errorDiv.innerHTML = `
        <h2 style="color: #991b1b;">Unable to Load Application</h2>
        <p style="color: #7f1d1d;">${MESSAGES.SUPABASE_UNAVAILABLE}</p>
        <button id="retry-btn" style="margin-top: 12px; padding: 12px 24px; background: #ef4444; color: white; border: none; border-radius: 4px; cursor: pointer;">
            Retry
        </button>
    `
    document.body.innerHTML = ''
    document.body.appendChild(errorDiv)
    
    const retryBtn = document.getElementById('retry-btn')
    if (retryBtn) {
        retryBtn.addEventListener('click', () => globalThis.location.reload())
    }
    
    console.error('Failed to initialize Supabase client:', error)
}

let searchDebounceTimeout = null
let realtimeChannel = null

globalThis.addEventListener('offline', () => {
    showToast(MESSAGES.NETWORK_ERROR, 'error')
})

globalThis.addEventListener('online', () => {
    showToast('Back online', 'success')
    loadMeals(1)
})

export function checkOnline() {
    if (!navigator.onLine) {
        showToast(MESSAGES.NETWORK_ERROR, 'error')
        return false
    }
    return true
}

document.addEventListener('DOMContentLoaded', async () => {
    initTheme()
    
    const { data: { user }, error } = await supabase.auth.getUser()
    
    if (error || !user) {
        globalThis.location.href = 'login.html'
        return
    }
    
    initMeals(supabase)
    initPullToRefresh(() => loadMeals(1, true))
    
    const signOutBtn = document.getElementById('sign-out-btn')
    const addMealForm = document.getElementById('add-meal-form')
    const searchInput = document.getElementById('meal-search')
    const sortSelect = document.getElementById('meal-sort')
    const filterSelect = document.getElementById('meal-filter')
    const batchSelectBtn = document.getElementById('batch-select-btn')
    
    if (!signOutBtn || !addMealForm || !searchInput || !sortSelect || !filterSelect) {
        showToast('Failed to initialize application. Please refresh the page.', 'error')
        return
    }
    
    if (batchSelectBtn) {
        batchSelectBtn.textContent = 'Loading...'
        batchSelectBtn.style.display = 'block'
        batchSelectBtn.disabled = true
    }
    
    loadMeals().then(() => {
        if (batchSelectBtn) {
            batchSelectBtn.textContent = 'Select Multiple'
            batchSelectBtn.disabled = false
        }
    })
    
    signOutBtn.onclick = signOut
    addMealForm.onsubmit = handleAddMeal
    
    searchInput.oninput = (e) => {
        clearTimeout(searchDebounceTimeout)
        searchDebounceTimeout = setTimeout(() => {
            handleSearch(e.target.value)
        }, CONFIG.SEARCH_DEBOUNCE_MS)
    }
    
    sortSelect.onchange = (e) => handleSort(e.target.value)
    filterSelect.onchange = (e) => handleFilter(e.target.value)
    
    let isLoadingMore = false
    globalThis.addEventListener('scroll', async () => {
        if (isLoadingMore || !hasMoreMeals()) return
        
        const scrollPosition = globalThis.scrollY + globalThis.innerHeight
        const documentHeight = document.documentElement.scrollHeight
        
        if (scrollPosition >= documentHeight - CONFIG.INFINITE_SCROLL_THRESHOLD) {
            isLoadingMore = true
            await loadMoreMeals()
            isLoadingMore = false
        }
    })
    
    realtimeChannel = supabase
        .channel('meals-changes')
        .on('postgres_changes', 
            { event: '*', schema: 'public', table: 'meals', filter: `user_id=eq.${user.id}` },
            () => {
                const currentPageElement = document.querySelector('.page-info')
                let pageToLoad = 1
                if (currentPageElement) {
                    const match = currentPageElement.textContent.match(/Page (\d+)/)
                    if (match) pageToLoad = parseInt(match[1])
                }
                loadMeals(pageToLoad)
            }
        )
        .subscribe((status) => {
            if (status === 'SUBSCRIPTION_ERROR') {
                console.error('Failed to subscribe to real-time updates')
            }
        })
})

function cleanup() {
    if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel)
        realtimeChannel = null
    }
    
    const undoTimeouts = getUndoTimeouts()
    undoTimeouts.forEach(timeout => clearTimeout(timeout))
    undoTimeouts.clear()
    
    if (searchDebounceTimeout) {
        clearTimeout(searchDebounceTimeout)
        searchDebounceTimeout = null
    }
    
    clearSortFilterTimeout()
}

globalThis.addEventListener('beforeunload', cleanup)

let isResubscribing = false

document.addEventListener('visibilitychange', async () => {
    if (document.hidden && realtimeChannel) {
        supabase.removeChannel(realtimeChannel)
        realtimeChannel = null
        isResubscribing = false
    } else if (!document.hidden && !realtimeChannel && !isResubscribing) {
        isResubscribing = true
        try {
            const { data: { user } } = await supabase.auth.getUser()
            if (user && !realtimeChannel) {
                const newChannel = supabase
                    .channel('meals-changes')
                    .on('postgres_changes', 
                        { event: '*', schema: 'public', table: 'meals', filter: `user_id=eq.${user.id}` },
                        () => {
                            const currentPageElement = document.querySelector('.page-info')
                            let pageToLoad = 1
                            if (currentPageElement) {
                                const match = currentPageElement.textContent.match(/Page (\d+)/)
                                if (match) pageToLoad = parseInt(match[1])
                            }
                            loadMeals(pageToLoad)
                        }
                    )
                
                const subscriptionResult = await newChannel.subscribe()
                if (subscriptionResult === 'SUBSCRIBED') {
                    realtimeChannel = newChannel
                }
            }
        } catch (error) {
            console.error('Failed to resubscribe to real-time updates:', error)
        } finally {
            isResubscribing = false
        }
    }
})

function signOut() {
    showModal(
        'Sign Out',
        'Are you sure you want to sign out? All your data is automatically saved.',
        async () => {
            try {
                cleanup()
                
                await supabase.auth.signOut()
                globalThis.location.href = 'login.html'
            } catch {
                showToast(MESSAGES.FAILED_TO_SIGNOUT, 'error')
            }
        }
    )
}