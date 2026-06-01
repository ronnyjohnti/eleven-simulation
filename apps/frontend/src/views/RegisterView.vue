<template>
  <div class="register-view max-w-md mx-auto p-6">
    <h1 class="text-xl font-bold mb-4">{{ t('auth.register') }}</h1>
    <form class="space-y-3" @submit.prevent="onSubmit">
      <div>
        <label class="block text-sm mb-1">{{ t('auth.name') }}</label>
        <input v-model="name" type="text" required class="w-full p-2 border rounded dark:bg-gray-800 dark:border-gray-700" />
      </div>
      <div>
        <label class="block text-sm mb-1">Email</label>
        <input v-model="email" type="email" required class="w-full p-2 border rounded dark:bg-gray-800 dark:border-gray-700" />
      </div>
      <div>
        <label class="block text-sm mb-1">{{ t('auth.password') }}</label>
        <input v-model="password" type="password" required class="w-full p-2 border rounded dark:bg-gray-800 dark:border-gray-700" />
      </div>
      <div class="flex gap-2 items-center">
        <button :disabled="auth.loading" class="px-4 py-2 bg-blue-600 text-white rounded">
          {{ auth.loading ? t('common.loading') : t('auth.register') }}
        </button>
        <span v-if="auth.error" class="text-red-600 text-sm">{{ auth.error }}</span>
      </div>
    </form>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/useAuthStore'

const { t } = useI18n()
const router = useRouter()
const auth = useAuthStore()
const name = ref('')
const email = ref('')
const password = ref('')

async function onSubmit() {
  try {
    await auth.register({ name: name.value, email: email.value, password: password.value })
    router.push('/')
  } catch (e) {
    // já tratado no store
  }
}
</script>
