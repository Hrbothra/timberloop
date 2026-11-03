import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const useTaskStore = create(
  persist(
    (set, _get) => ({
      tasks: [],
      addTask: (text) => {
        const newTask = {
          id: Date.now(),
          text: text.trim(),
          completed: false,
        }
        set((state) => ({
          tasks: [...state.tasks, newTask],
        }))
      },
      toggleTask: (id) => {
        set((state) => ({
          tasks: state.tasks.map((task) =>
            task.id === id ? { ...task, completed: !task.completed } : task
          ),
        }))
      },
      removeTask: (id) => {
        set((state) => ({
          tasks: state.tasks.filter((task) => task.id !== id),
        }))
      },
      clearCompleted: () => {
        set((state) => ({
          tasks: state.tasks.filter((task) => !task.completed),
        }))
      },
    }),
    {
      name: 'focus-forge-tasks',
    }
  )
)