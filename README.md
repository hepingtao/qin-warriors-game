# 秦始皇大战兵马俑

一个用 Phaser、Vite、TypeScript 和 Electron 制作的 2D 浏览器动作原型。玩家扮演秦始皇，在地宫中用剑气镇压一波波苏醒的兵马俑。

## 本地运行

```powershell
npm install
npm run dev
```

打开 `http://127.0.0.1:5173/`。

## 打包网页版本

```powershell
npm run build
```

产物会生成到 `dist/`。

## 打包 Windows exe

```powershell
npm run dist:exe
```

产物会生成到 `release/`。exe 文件较大，不建议直接提交进 GitHub 仓库。

## 操作

- `WASD` 或方向键：移动
- `空格` 或鼠标按下：释放剑气
- `R`：重开
