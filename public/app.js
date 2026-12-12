document.querySelectorAll('[data-copy]').forEach(button=>button.addEventListener('click',async()=>{const status=document.getElementById('copy-status');try{await navigator.clipboard.writeText(new URL(button.dataset.copy,location.origin).href);status.textContent='Ссылка скопирована';}catch{status.textContent='Скопируйте адрес страницы из строки браузера.';}}));
import('./interactive.js');
