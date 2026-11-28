// Entry point: loads the fonts and styles, then starts the app.
import '@fontsource/caveat/500.css';
import '@fontsource/caveat/600.css';
import '@fontsource/shantell-sans/400.css';
import '@fontsource/shantell-sans/500.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './styles.css';

import { mount } from 'svelte';
import App from './App.svelte';

mount(App, { target: document.getElementById('app') });
