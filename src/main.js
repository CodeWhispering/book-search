import '@fontsource/literata/latin-500';
import '@fontsource/literata/latin-600';
import '@fontsource/literata/latin-400-italic';
import '@fontsource/work-sans/latin-400';
import '@fontsource/work-sans/latin-500';
import '@fontsource/work-sans/latin-600';
import './style.css';

import { createApp } from 'vue';
import App from './App.vue';
import { createStore } from './store.js';

createApp(App, { store: createStore() }).mount('#app');
