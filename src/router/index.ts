import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '@/views/HomeView.vue'
import AdminView from '@/views/AdminView.vue'
import NotFoundView from '@/views/NotFoundView.vue'
import { redirectRoom, roomFromParam } from './rooms'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/',
      name: 'home',
      component: HomeView
    },
    {
      path: '/room/:roomId',
      name: 'room',
      component: () => import('@/views/RoomView.vue'),
      props: route => ({ roomId: roomFromParam(String(route.params.roomId)) })
    },
    { path: '/room', redirect: { name: 'home' } },
    {
      path: '/download',
      name: 'download',
      component: () => import('@/views/DownloadView.vue')
    },
    {
      path: '/admin',
      name: 'admin',
      component: AdminView
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: NotFoundView
    }
  ]
})

router.beforeEach(redirectRoom)

export default router
