import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { queryClient, apiRequest } from "@/lib/queryClient";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TaskCard } from "@/components/TaskCard";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { 
  Plus, 
  Search, 
  Zap, 
  Clock, 
  CheckCircle, 
  XCircle, 
  AlertCircle,
  Loader2,
  Send,
  Bot,
  Eye,
  ListTodo,
  Sparkles,
  Filter,
  Trash2,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Task, User, TaskAutomation, N8nSettings } from "@shared/schema";
import { useLanguage, translations } from "@/lib/i18n";

export default function Tasks() {
  const { language } = useLanguage();
  const t = translations[language];
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [newTask, setNewTask] = useState({ title: "", description: "", assigneeId: "", priority: "medium", dueDate: "" });
  const [reviewDialogOpen, setReviewDialogOpen] = useState(false);
  const [selectedAutomation, setSelectedAutomation] = useState<TaskAutomation | null>(null);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const { data: tasks = [], isLoading } = useQuery<Task[]>({
    queryKey: ["/api/tasks"],
  });

  const { data: users = [] } = useQuery<User[]>({
    queryKey: ["/api/users"],
  });

  const { data: n8nSettings } = useQuery<N8nSettings>({
    queryKey: ["/api/n8n/settings"],
  });

  const { data: pendingAutomations = [] } = useQuery<TaskAutomation[]>({
    queryKey: ["/api/automations/pending"],
    refetchInterval: 10000,
  });

  const { data: allAutomations = [] } = useQuery<TaskAutomation[]>({
    queryKey: ["/api/automations"],
  });

  const createTaskMutation = useMutation({
    mutationFn: async (data: { title: string; description?: string; assigneeId?: string; priority: string; dueDate?: string }) => {
      return await apiRequest("POST", "/api/tasks", {
        title: data.title,
        description: data.description || null,
        assigneeId: data.assigneeId || null,
        priority: data.priority,
        dueDate: data.dueDate ? new Date(data.dueDate).toISOString() : null,
        status: "pending",
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setNewTask({ title: "", description: "", assigneeId: "", priority: "medium", dueDate: "" });
      setDialogOpen(false);
      toast({ title: "Task created", description: "Your new task has been added." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to create task.", variant: "destructive" });
    },
  });

  const updateTaskMutation = useMutation({
    mutationFn: async ({ id, status }: { id: number; status: string }) => {
      return await apiRequest("PATCH", `/api/tasks/${id}`, { status });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
    },
  });

  const sendToN8nMutation = useMutation({
    mutationFn: async (taskId: number) => {
      return await apiRequest("POST", "/api/automations/send", { taskId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/automations/pending"] });
      toast({ 
        title: "Task sent to n8n", 
        description: "The AI is now processing your task. You'll be notified when it's ready for review." 
      });
    },
    onError: (error: any) => {
      const message = error.message?.includes("n8n is not configured") 
        ? "Please configure your n8n webhook URL in the settings first."
        : "Failed to send task to n8n. Please check your configuration.";
      toast({ title: "Error", description: message, variant: "destructive" });
    },
  });

  const approveMutation = useMutation({
    mutationFn: async (automationId: number) => {
      return await apiRequest("POST", `/api/automations/${automationId}/approve`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/automations/pending"] });
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      setReviewDialogOpen(false);
      setSelectedAutomation(null);
      toast({ title: "Approved", description: "The AI suggestion has been approved and the task is complete." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to approve automation.", variant: "destructive" });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: async ({ id, reason }: { id: number; reason?: string }) => {
      return await apiRequest("POST", `/api/automations/${id}/reject`, { reason });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/automations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/automations/pending"] });
      setReviewDialogOpen(false);
      setSelectedAutomation(null);
      toast({ title: "Rejected", description: "The AI suggestion has been rejected." });
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to reject automation.", variant: "destructive" });
    },
  });

  const deleteTaskMutation = useMutation({
    mutationFn: async (taskId: number) => {
      return await apiRequest("DELETE", `/api/tasks/${taskId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/tasks"] });
      queryClient.invalidateQueries({ queryKey: ["/api/automations"] });
      queryClient.invalidateQueries({ queryKey: ["/api/automations/pending"] });
      toast({ 
        title: language === 'ar' ? "تم الحذف" : "Deleted", 
        description: language === 'ar' ? "تم حذف المهمة بنجاح" : "Task has been deleted successfully" 
      });
    },
    onError: () => {
      toast({ 
        title: language === 'ar' ? "خطأ" : "Error", 
        description: language === 'ar' ? "فشل حذف المهمة" : "Failed to delete task", 
        variant: "destructive" 
      });
    },
  });

  const handleDeleteTask = (taskId: number) => {
    deleteTaskMutation.mutate(taskId);
  };

  const handleToggle = (id: string) => {
    const task = tasks.find(t => String(t.id) === id);
    if (task) {
      const newStatus = task.status === "completed" ? "pending" : "completed";
      updateTaskMutation.mutate({ id: task.id, status: newStatus });
    }
  };

  const handleCreateTask = () => {
    if (newTask.title) {
      createTaskMutation.mutate({
        title: newTask.title,
        description: newTask.description || undefined,
        assigneeId: newTask.assigneeId || undefined,
        priority: newTask.priority,
        dueDate: newTask.dueDate || undefined,
      });
    }
  };

  const handleSendToN8n = (taskId: number) => {
    if (!n8nSettings?.isEnabled) {
      toast({ 
        title: "n8n not configured", 
        description: "Please enable n8n integration in the settings first.",
        variant: "destructive",
      });
      return;
    }
    sendToN8nMutation.mutate(taskId);
  };

  const handleReview = (automation: TaskAutomation) => {
    const task = tasks.find(t => t.id === automation.taskId);
    setSelectedTask(task || null);
    setSelectedAutomation(automation);
    setReviewDialogOpen(true);
  };

  const getUserById = (userId: string | null) => {
    if (!userId) return null;
    return users.find(u => u.id === userId);
  };

  const getTaskById = (taskId: number | null) => {
    if (!taskId) return null;
    return tasks.find(t => t.id === taskId);
  };

  const getAutomationForTask = (taskId: number) => {
    return allAutomations.find(a => a.taskId === taskId);
  };

  const getStatusIcon = (status: string | null) => {
    switch (status) {
      case 'processing':
        return <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />;
      case 'ready':
        return <AlertCircle className="h-4 w-4 text-amber-400" />;
      case 'approved':
        return <CheckCircle className="h-4 w-4 text-emerald-400" />;
      case 'rejected':
        return <XCircle className="h-4 w-4 text-red-400" />;
      default:
        return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  const filteredTasks = tasks.filter((task) => {
    const matchesFilter = filter === "all" || task.status === filter;
    const matchesSearch = task.title.toLowerCase().includes(search.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const isN8nConfigured = n8nSettings?.isEnabled && n8nSettings?.webhookUrl;

  const taskStats = {
    total: tasks.length,
    pending: tasks.filter(t => t.status === "pending").length,
    inProgress: tasks.filter(t => t.status === "in_progress").length,
    completed: tasks.filter(t => t.status === "completed").length,
  };

  return (
    <div className="p-4 md:p-6 space-y-6 w-full overflow-x-hidden">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-500 to-teal-500">
            <ListTodo className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight" data-testid="text-tasks-title">{t.tasks?.title || "Tasks"}</h1>
            <p className="text-muted-foreground text-sm">{t.tasks?.subtitle || "Manage and track your team's work"}</p>
          </div>
        </div>
        <div className="flex items-center gap-3 flex-wrap">
          {pendingAutomations.length > 0 && (
            <Badge variant="outline" className="gap-2 px-3 py-1.5 border-amber-500/30 bg-amber-500/10">
              <Bot className="h-3 w-3 text-amber-400" />
              <span className="text-amber-400 text-xs">{pendingAutomations.length} {t.tasks?.pendingReview || "pending review"}</span>
            </Badge>
          )}
          <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2" data-testid="button-new-task">
                <Plus className="h-4 w-4" />
                {t.tasks?.newTask || "New Task"}
              </Button>
            </DialogTrigger>
            <DialogContent className="glass border-white/10">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-cyan-400" />
                  {t.tasks?.createNewTask || "Create New Task"}
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="title">{t.tasks?.taskTitle || "Title"}</Label>
                  <Input
                    id="title"
                    placeholder={t.tasks?.titlePlaceholder || "What needs to be done?"}
                    value={newTask.title}
                    onChange={(e) => setNewTask({ ...newTask, title: e.target.value })}
                    className="bg-white/5 border-white/10 focus:border-cyan-500/50"
                    data-testid="input-task-title"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="description">{t.tasks?.description || "Description"}</Label>
                  <Textarea
                    id="description"
                    placeholder={t.tasks?.descriptionPlaceholder || "Add more details..."}
                    value={newTask.description}
                    onChange={(e) => setNewTask({ ...newTask, description: e.target.value })}
                    className="bg-white/5 border-white/10 focus:border-cyan-500/50 min-h-[100px]"
                    data-testid="input-task-description"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="assignee">{t.tasks?.assignee || "Assignee"}</Label>
                    <Select
                      value={newTask.assigneeId}
                      onValueChange={(value) => setNewTask({ ...newTask, assigneeId: value })}
                    >
                      <SelectTrigger className="bg-white/5 border-white/10" data-testid="select-task-assignee">
                        <SelectValue placeholder={t.tasks?.selectAssignee || "Select..."} />
                      </SelectTrigger>
                      <SelectContent>
                        {users.map((user) => (
                          <SelectItem key={user.id} value={user.id}>
                            {`${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="priority">{t.tasks?.priority || "Priority"}</Label>
                    <Select
                      value={newTask.priority}
                      onValueChange={(value) => setNewTask({ ...newTask, priority: value })}
                    >
                      <SelectTrigger className="bg-white/5 border-white/10" data-testid="select-task-priority">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="high">{t.tasks?.priorityHigh || "High"}</SelectItem>
                        <SelectItem value="medium">{t.tasks?.priorityMedium || "Medium"}</SelectItem>
                        <SelectItem value="low">{t.tasks?.priorityLow || "Low"}</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="dueDate">{t.tasks?.dueDate || "Due Date"}</Label>
                  <Input
                    id="dueDate"
                    type="date"
                    value={newTask.dueDate}
                    onChange={(e) => setNewTask({ ...newTask, dueDate: e.target.value })}
                    className="bg-white/5 border-white/10"
                    data-testid="input-task-due-date"
                  />
                </div>
                <Button 
                  className="w-full" 
                  onClick={handleCreateTask}
                  disabled={createTaskMutation.isPending}
                  data-testid="button-create-task"
                >
                  {createTaskMutation.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      {t.tasks?.creating || "Creating..."}
                    </>
                  ) : (t.tasks?.createTask || "Create Task")}
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: t.tasks?.total || "Total", value: taskStats.total, color: "from-slate-500 to-slate-600" },
          { label: t.tasks?.pending || "Pending", value: taskStats.pending, color: "from-amber-500 to-orange-500" },
          { label: t.tasks?.inProgress || "In Progress", value: taskStats.inProgress, color: "from-cyan-500 to-blue-500" },
          { label: t.tasks?.completed || "Completed", value: taskStats.completed, color: "from-emerald-500 to-green-500" },
        ].map((stat) => (
          <div key={stat.label} className="glass rounded-xl p-4 border border-white/5">
            <p className="text-xs text-muted-foreground">{stat.label}</p>
            <p className={`text-2xl font-bold bg-gradient-to-r ${stat.color} bg-clip-text text-transparent`}>
              {stat.value}
            </p>
          </div>
        ))}
      </div>

      <Tabs defaultValue="tasks" className="w-full">
        <TabsList className="bg-white/5 border border-white/10">
          <TabsTrigger value="tasks" className="data-[state=active]:bg-white/10" data-testid="tab-tasks">
            {t.tasks?.allTasks || "All Tasks"}
          </TabsTrigger>
          <TabsTrigger value="automation" className="gap-2 data-[state=active]:bg-white/10" data-testid="tab-automation">
            <Zap className="h-4 w-4" />
            {t.tasks?.automation || "Automation"}
            {pendingAutomations.length > 0 && (
              <Badge variant="secondary" className="ml-1 bg-amber-500/20 text-amber-400">{pendingAutomations.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="tasks" className="mt-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder={t.tasks?.searchTasks || "Search tasks..."}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-10 bg-white/5 border-white/10 focus:border-cyan-500/50"
                data-testid="input-search-tasks"
              />
            </div>
            <Select value={filter} onValueChange={setFilter}>
              <SelectTrigger className="w-[180px] bg-white/5 border-white/10" data-testid="select-task-filter">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder={t.tasks?.filter || "Filter"} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t.tasks?.allTasks || "All Tasks"}</SelectItem>
                <SelectItem value="pending">{t.tasks?.pending || "Pending"}</SelectItem>
                <SelectItem value="in_progress">{t.tasks?.inProgress || "In Progress"}</SelectItem>
                <SelectItem value="completed">{t.tasks?.completed || "Completed"}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <Card className="glass border-white/5">
            <CardContent className="p-4 space-y-3">
              {isLoading ? (
                Array(5).fill(0).map((_, i) => (
                  <Skeleton key={i} className="h-16 w-full bg-white/5" />
                ))
              ) : filteredTasks.length > 0 ? (
                filteredTasks.map((task) => {
                  const assignee = getUserById(task.assigneeId);
                  const automation = getAutomationForTask(task.id);
                  return (
                    <div key={task.id} className="flex items-center gap-3">
                      <div className="flex-1">
                        <TaskCard
                          id={String(task.id)}
                          title={task.title}
                          assignee={assignee ? {
                            name: `${assignee.firstName || ''} ${assignee.lastName || ''}`.trim() || assignee.email || (t.tasks?.unassigned || 'Unassigned'),
                            avatar: assignee.profileImageUrl
                          } : { name: t.tasks?.unassigned || "Unassigned" }}
                          priority={task.priority as "high" | "medium" | "low"}
                          status={task.status as "pending" | "in_progress" | "completed"}
                          dueDate={task.dueDate ? new Date(task.dueDate).toLocaleDateString(language === 'ar' ? "ar-SA" : "en-US", { month: "short", day: "numeric" }) : (t.tasks?.noDate || "No date")}
                          onToggle={() => handleToggle(String(task.id))}
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        {automation && (
                          <Badge 
                            variant="outline" 
                            className="gap-1.5 cursor-pointer border-white/10 hover:bg-white/5"
                            onClick={() => automation.status === 'ready' && handleReview(automation)}
                            data-testid={`badge-automation-${task.id}`}
                          >
                            {getStatusIcon(automation.status)}
                            <span className="text-xs capitalize">{automation.status}</span>
                          </Badge>
                        )}
                        {isN8nConfigured && task.status !== 'completed' && !automation && (
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-8 w-8 hover:bg-cyan-500/10 hover:text-cyan-400"
                            onClick={() => handleSendToN8n(task.id)}
                            disabled={sendToN8nMutation.isPending}
                            data-testid={`button-send-n8n-${task.id}`}
                          >
                            {sendToN8nMutation.isPending ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Send className="h-4 w-4" />
                            )}
                          </Button>
                        )}
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-8 w-8 hover:bg-red-500/10 hover:text-red-400"
                          onClick={() => handleDeleteTask(task.id)}
                          disabled={deleteTaskMutation.isPending}
                          data-testid={`button-delete-task-${task.id}`}
                        >
                          {deleteTaskMutation.isPending ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </Button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <ListTodo className="h-12 w-12 mx-auto mb-3 opacity-30" />
                  <p className="text-sm mb-1">{search ? (t.tasks?.noTasksMatch || "No tasks match your search") : (t.tasks?.noTasksYet || "No tasks yet")}</p>
                  <p className="text-xs">{t.tasks?.createFirstTask || "Create your first task to get started"}</p>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="automation" className="mt-6 space-y-4">
          {!isN8nConfigured && (
            <Card className="glass border-white/5 border-dashed">
              <CardContent className="p-8 text-center">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-violet-500/20 to-purple-500/20 flex items-center justify-center mx-auto mb-4">
                  <Zap className="h-8 w-8 text-violet-400" />
                </div>
                <h3 className="text-lg font-semibold mb-2">{t.tasks?.n8nNotConfigured || "n8n Integration Not Configured"}</h3>
                <p className="text-muted-foreground mb-6 max-w-md mx-auto">
                  {t.tasks?.n8nDescription || "Connect your n8n instance to automate tasks with AI-powered workflows"}
                </p>
                <Button onClick={() => setLocation("/n8n-settings")} className="gap-2" data-testid="button-configure-n8n">
                  <Zap className="h-4 w-4" />
                  {t.tasks?.configureN8n || "Configure n8n"}
                </Button>
              </CardContent>
            </Card>
          )}

          {isN8nConfigured && (
            <div className="grid gap-4">
              {pendingAutomations.length > 0 && (
                <Card className="glass border-amber-500/20">
                  <CardHeader className="pb-3">
                    <CardTitle className="flex items-center gap-2 text-lg">
                      <AlertCircle className="h-5 w-5 text-amber-400" />
                      {t.tasks?.pendingReviewTitle || "Pending Review"}
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {pendingAutomations.map((automation) => {
                      const task = getTaskById(automation.taskId);
                      return (
                        <div 
                          key={automation.id} 
                          className="flex items-center justify-between p-4 rounded-xl bg-white/5 border border-white/10 hover:bg-white/10 transition-colors cursor-pointer"
                          onClick={() => handleReview(automation)}
                          data-testid={`card-pending-automation-${automation.id}`}
                        >
                          <div className="flex items-center gap-3">
                            <div className="p-2 rounded-lg bg-cyan-500/10">
                              <Bot className="h-5 w-5 text-cyan-400" />
                            </div>
                            <div>
                              <p className="font-medium">{task?.title || (t.tasks?.unknownTask || 'Unknown Task')}</p>
                              <p className="text-sm text-muted-foreground">
                                {t.tasks?.suggestionReady || "Suggestion ready for review"}
                              </p>
                            </div>
                          </div>
                          <Button variant="outline" size="sm" className="gap-2" data-testid={`button-review-${automation.id}`}>
                            <Eye className="h-4 w-4" />
                            {t.tasks?.review || "Review"}
                          </Button>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              )}

              <Card className="glass border-white/5">
                <CardHeader className="pb-3">
                  <CardTitle className="text-lg">{t.tasks?.automationHistory || "Automation History"}</CardTitle>
                </CardHeader>
                <CardContent>
                  {allAutomations.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Bot className="h-10 w-10 mx-auto mb-3 opacity-30" />
                      <p className="text-sm">{t.tasks?.noAutomationsYet || "No automations yet"}</p>
                      <p className="text-xs mt-1">{t.tasks?.sendTaskToN8n || "Send a task to n8n to get started"}</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {allAutomations.map((automation) => {
                        const task = getTaskById(automation.taskId);
                        return (
                          <div 
                            key={automation.id} 
                            className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5"
                            data-testid={`card-automation-history-${automation.id}`}
                          >
                            <div className="flex items-center gap-3">
                              {getStatusIcon(automation.status)}
                              <div>
                                <p className="font-medium text-sm">{task?.title || (t.tasks?.unknownTask || 'Unknown Task')}</p>
                                <p className="text-xs text-muted-foreground capitalize">
                                  {automation.status} • {new Date(automation.createdAt!).toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US')}
                                </p>
                              </div>
                            </div>
                            {automation.status === 'ready' && (
                              <Button 
                                variant="outline" 
                                size="sm"
                                onClick={() => handleReview(automation)}
                                data-testid={`button-view-automation-${automation.id}`}
                              >
                                {t.tasks?.review || "Review"}
                              </Button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <Dialog open={reviewDialogOpen} onOpenChange={setReviewDialogOpen}>
        <DialogContent className="max-w-2xl glass border-white/10">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-cyan-400" />
              {language === 'ar' ? 'مراجعة الاقتراح' : 'Review Suggestion'}
            </DialogTitle>
            <DialogDescription>
              {selectedTask?.title || 'Task'}
            </DialogDescription>
          </DialogHeader>
          
          {selectedAutomation && (
            <div className="space-y-4 pt-4">
              <div className="p-4 rounded-xl bg-white/5 border border-white/10">
                <h4 className="text-sm font-medium mb-2">{language === 'ar' ? 'استجابة سير العمل:' : 'Workflow Response:'}</h4>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {selectedAutomation.aiSuggestion || (language === 'ar' ? 'لا توجد استجابة متاحة' : 'No response available')}
                </p>
              </div>
              
              <div className="flex gap-3">
                <Button 
                  className="flex-1 bg-emerald-500 hover:bg-emerald-600"
                  onClick={() => approveMutation.mutate(selectedAutomation.id)}
                  disabled={approveMutation.isPending}
                  data-testid="button-approve-automation"
                >
                  {approveMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <CheckCircle className="h-4 w-4 mr-2" />
                  )}
                  Approve
                </Button>
                <Button 
                  variant="outline"
                  className="flex-1 border-red-500/30 text-red-400 hover:bg-red-500/10"
                  onClick={() => rejectMutation.mutate({ id: selectedAutomation.id })}
                  disabled={rejectMutation.isPending}
                  data-testid="button-reject-automation"
                >
                  {rejectMutation.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <XCircle className="h-4 w-4 mr-2" />
                  )}
                  Reject
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
