import './styles.css';
import { AppController } from './ui/AppController';

const root = document.getElementById('app');
if (root) {
  const app = new AppController(root);
  void app.boot();
}
