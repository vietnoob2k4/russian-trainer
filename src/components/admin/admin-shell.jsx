"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { BrandLogo } from "@/components/layout/brand-logo";
import { LanguageSwitch } from "@/components/layout/language-switch";
import { ThemeSwitch } from "@/components/layout/theme-switch";
import { UserAvatarBadge, UserMenu } from "@/components/layout/user-menu";
import { AccountSecurityDialog } from "@/components/layout/account-security-dialog";
import { useTrainer } from "@/providers/trainer-provider";
import { useChat } from "@/providers/chat-provider";
import { useRussoTheme } from "@/lib/client/theme";
import { adminSections, roleName } from "@/lib/shared/permissions";
import { pick } from "@/lib/shared/i18n";
import { ModuleSvgIcon } from "./admin-modules";

const FALLBACK_MODULES = [
  {
    id: "mod-overview",
    code: "OVERVIEW",
    name: "Tổng quan & Thống kê",
    nameRu: "Статистика и обзор",
    icon: "chart",
    operations: [
      {
        id: "op-overview-view",
        code: "OVERVIEW_DASHBOARD",
        name: "Thống kê tổng quan",
        nameRu: "Сводка и графики",
        permissionCode: "OVERVIEW_VIEW",
        url: "/admin",
      },
    ],
  },
  {
    id: "mod-users-access",
    code: "USERS_ACCESS",
    name: "Người dùng & Phân quyền",
    nameRu: "Пользователи и доступ",
    icon: "users",
    operations: [
      {
        id: "op-users-list",
        code: "USER_LIST",
        name: "Người dùng",
        nameRu: "Пользователи",
        permissionCode: "USER_VIEW",
        url: "/admin/users",
      },
      {
        id: "op-roles-user-role",
        code: "USER_ROLE_MANAGE",
        name: "Vai trò & User-Role",
        nameRu: "Роли и права",
        permissionCode: "ROLE_VIEW",
        url: "/admin/roles",
      },
      {
        id: "op-modules-manage",
        code: "MODULE_MANAGE",
        name: "Quản lý Module",
        nameRu: "Модули меню",
        permissionCode: "ROLE_VIEW",
        url: "/admin/modules",
      },
      {
        id: "op-operations-manage",
        code: "OPERATION_MANAGE",
        name: "Quản lý Chức năng",
        nameRu: "Операции меню",
        permissionCode: "ROLE_VIEW",
        url: "/admin/operations",
      },
    ],
  },
  {
    id: "mod-exercises",
    code: "EXERCISES",
    name: "Quản lý bài tập",
    nameRu: "Задания и тесты",
    icon: "exercises",
    operations: [
      {
        id: "op-exercises-list",
        code: "EXERCISE_EXAMS",
        name: "Bộ bài tập",
        nameRu: "Тесты и наборы",
        permissionCode: "EXAM_VIEW",
        url: "/admin/exercises",
      },
      {
        id: "op-questions-bank",
        code: "EXERCISE_QUESTIONS",
        name: "Ngân hàng câu hỏi",
        nameRu: "Банк вопросов",
        permissionCode: "QUESTION_VIEW",
        url: "/admin/exercises?tab=questions",
      },
    ],
  },
  {
    id: "mod-content",
    code: "CONTENT",
    name: "Nội dung & Góp ý",
    nameRu: "Контент и отзывы",
    icon: "blog",
    operations: [
      {
        id: "op-posts-moderate",
        code: "BLOG_POSTS_REVIEW",
        name: "Duyệt bài viết",
        nameRu: "Модерация статей",
        permissionCode: "BLOG_VIEW",
        url: "/admin/posts",
      },
      {
        id: "op-feedback-list",
        code: "FEEDBACK_LIST",
        name: "Góp ý bạn đọc",
        nameRu: "Отзывы читателей",
        permissionCode: "FEEDBACK_VIEW",
        url: "/admin/feedback",
      },
    ],
  },
  {
    id: "mod-teaching",
    code: "LEARNING",
    name: "Học tập & Luyện thi",
    nameRu: "Обучение и тесты",
    icon: "book",
    operations: [
      {
        id: "op-teaching-portal",
        code: "TEACHING_PORTAL",
        name: "Trang chính",
        nameRu: "Главная",
        permissionCode: "",
        url: "/portal",
      },
      {
        id: "op-teaching-practice",
        code: "TEACHER_PRACTICE",
        name: "Luyện tập & Tạo đề",
        nameRu: "Тренировка и тесты",
        permissionCode: "",
        url: "/practice",
      },
      {
        id: "op-teaching-library",
        code: "TEACHER_LIBRARY",
        name: "Kho đề đã lưu",
        nameRu: "Банк тестов",
        permissionCode: "",
        url: "/library",
      },
      {
        id: "op-teaching-history",
        code: "LEARNING_HISTORY",
        name: "Lịch sử làm bài",
        nameRu: "История попыток",
        permissionCode: "",
        url: "/history",
      },
      {
        id: "op-teaching-guide",
        code: "TEACHER_GUIDE",
        name: "Cách học hiệu quả",
        nameRu: "Методика",
        permissionCode: "",
        url: "/guide",
      },
    ],
  },
  {
    id: "mod-communication",
    code: "COMMUNICATION",
    name: "Trao đổi & Tin nhắn",
    nameRu: "Чат и сообщения",
    icon: "message",
    operations: [
      {
        id: "op-chat-messages",
        code: "CHAT_MESSAGES",
        name: "Tin nhắn trực tuyến",
        nameRu: "Сообщения",
        permissionCode: "CHAT_USE",
        url: "/messages",
      },
    ],
  },
  {
    id: "mod-system",
    code: "SYSTEM_PROFILE",
    name: "Tài khoản cá nhân",
    nameRu: "Личный кабинет",
    icon: "sliders",
    operations: [
      {
        id: "op-profile-view",
        code: "ADMIN_PROFILE",
        name: "Thông tin cá nhân",
        nameRu: "Личный профиль",
        permissionCode: "",
        url: "/profile",
      },
    ],
  },
  {
    id: "mod-public",
    code: "PUBLIC",
    name: "Cổng công khai",
    nameRu: "Публичный блог",
    icon: "globe",
    operations: [
      {
        id: "op-blog-public",
        code: "PUBLIC_BLOG_LINK",
        name: "Blog tiếng Nga",
        nameRu: "Блог о русском",
        permissionCode: "",
        url: "/",
      },
    ],
  },
];

function isOperationActive(opUrl, pathname, queryString) {
  if (!opUrl) return false;
  const [targetPath, targetQuery] = opUrl.split("?");
  if (targetPath === "/") return pathname === "/";
  if (targetPath === "/admin") return pathname === "/admin" && !targetQuery;
  if (targetQuery) {
    if (pathname !== targetPath) return false;
    const expected = new URLSearchParams(targetQuery);
    const actual = new URLSearchParams(queryString);
    for (const [k, v] of expected.entries()) {
      if (actual.get(k) !== v) return false;
    }
    return true;
  }
  if (targetPath === "/practice") {
    return (
      pathname === "/practice" || pathname === "/exam" || pathname === "/result"
    );
  }
  if (targetPath === "/admin/exercises") {
    const actual = new URLSearchParams(queryString);
    return pathname === "/admin/exercises" && actual.get("tab") !== "questions";
  }
  return pathname === targetPath || pathname.startsWith(`${targetPath}/`);
}

function AdminDynamicMenu({
  modules,
  pendingCount,
  chatUnread,
  onNavigate,
  lang,
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const queryString = searchParams.toString();
  const [collapsed, setCollapsed] = useState({});

  function toggleModule(code) {
    setCollapsed((old) => ({ ...old, [code]: !old[code] }));
  }

  return (
    <nav
      className="admin-module-nav"
      aria-label={pick(lang, "Menu phân hệ quản trị", "Меню модулей")}
    >
      {modules.map((mod) => {
        const hasActiveChild = (mod.operations || []).some((op) =>
          isOperationActive(op.url, pathname, queryString),
        );
        const isOpen =
          collapsed[mod.code] !== undefined ? !collapsed[mod.code] : true;

        return (
          <div
            key={mod.id || mod.code}
            className={`admin-module-group${hasActiveChild ? " has-active" : ""}`}
          >
            <button
              type="button"
              className="admin-module-trigger"
              aria-expanded={isOpen}
              onClick={() => toggleModule(mod.code)}
            >
              <span className="admin-module-icon" aria-hidden="true">
                <ModuleSvgIcon name={mod.icon} />
              </span>
              <span className="admin-module-name">
                {lang === "ru" ? mod.nameRu || mod.name : mod.name}
              </span>
              <span
                className={`admin-module-caret${isOpen ? " is-open" : ""}`}
                aria-hidden="true"
              >
                ▾
              </span>
            </button>

            {isOpen && (
              <div className="admin-module-ops">
                {(mod.operations || []).map((op, idx) => {
                  const active = isOperationActive(
                    op.url,
                    pathname,
                    queryString,
                  );
                  const showBadge =
                    op.url === "/admin/posts" && pendingCount > 0;
                  const showChatBadge =
                    op.url === "/messages" && chatUnread > 0;
                  return (
                    <Link
                      key={op.id || op.code}
                      href={op.url}
                      aria-current={active ? "page" : undefined}
                      className={`admin-op-link${active ? " active" : ""}`}
                      onClick={(e) => {
                        if (op.url?.startsWith("/") && onNavigate) {
                          e.preventDefault();
                          onNavigate(op.url);
                        }
                      }}
                    >
                      <span className="admin-op-index">{idx + 1}.</span>
                      <span className="admin-op-label">
                        {lang === "ru" ? op.nameRu || op.name : op.name}
                      </span>
                      {showBadge && (
                        <span className="admin-nav-badge">{pendingCount}</span>
                      )}
                      {showChatBadge && (
                        <span className="admin-nav-badge">
                          {chatUnread > 99 ? "99+" : chatUnread}
                        </span>
                      )}
                      {op.url === "/" && (
                        <span className="admin-op-ext" aria-hidden="true">
                          ↗
                        </span>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

export function AdminShell({ children }) {
  const pathname = usePathname();
  const trainer = useTrainer();
  const chat = useChat();
  const theme = useRussoTheme();
  const {
    user,
    profile,
    api,
    can,
    logout,
    busy,
    securityOpen,
    setSecurityOpen,
    lang,
  } = trainer;
  const [pendingCount, setPendingCount] = useState(0);
  const [menuModules, setMenuModules] = useState(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const canStudyMenu =
    !user?.isAdmin &&
    (!user ||
      adminSections(user).length === 0 ||
      can("EXAM_GENERATE") ||
      can("EXAM_SEED"));

  const visibleModules =
    menuModules && menuModules.length > 0
      ? menuModules
      : FALLBACK_MODULES.filter(
          (m) =>
            (m.code !== "LEARNING" && m.code !== "TEACHING") || canStudyMenu,
        )
          .map((m) => ({
            ...m,
            operations: m.operations.filter(
              (op) =>
                (!op.permissionCode || can(op.permissionCode)) &&
                (!user?.isAdmin ||
                  !/^\/(portal|practice|library|history|guide)/.test(
                    op.url || "",
                  )),
            ),
          }))
          .filter((m) => m.operations.length > 0);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  const loadPending = useCallback(() => {
    if (!user?.isAdmin && !user?.permissions?.includes("BLOG_VIEW")) return;
    api("/api/admin/blog", { action: "list", status: "pending", limit: 1 })
      .then((data) => {
        if (typeof data?.statusCounts?.pending === "number") {
          setPendingCount(data.statusCounts.pending);
        }
      })
      .catch(() => {});
  }, [api, user?.isAdmin, user?.permissions]);

  const loadMenu = useCallback(() => {
    if (!user) {
      setMenuModules(null);
      return;
    }
    api("/api/menu", { action: "list" })
      .then((data) => {
        if (Array.isArray(data?.modules)) {
          setMenuModules(data.modules);
        }
      })
      .catch(() => {});
  }, [api, user]);

  useEffect(() => {
    loadPending();
    loadMenu();
  }, [loadPending, loadMenu, pathname]);

  useEffect(() => {
    const onPending = () => loadPending();
    const onMenu = () => loadMenu();
    window.addEventListener("russo-admin-pending-refresh", onPending);
    window.addEventListener("russo-admin-menu-refresh", onMenu);
    return () => {
      window.removeEventListener("russo-admin-pending-refresh", onPending);
      window.removeEventListener("russo-admin-menu-refresh", onMenu);
    };
  }, [loadMenu, loadPending]);

  const pageTitle =
    pathname === "/admin"
      ? pick(lang, "Thống kê", "Статистика")
      : pathname.startsWith("/admin/users")
        ? pick(lang, "Người dùng", "Пользователи")
        : pathname.startsWith("/admin/roles")
          ? pick(lang, "Vai trò & User-Role", "Роли и права")
          : pathname.startsWith("/admin/modules")
            ? pick(lang, "Quản lý Module", "Модули меню")
            : pathname.startsWith("/admin/operations")
              ? pick(lang, "Quản lý Chức năng", "Операции меню")
              : pathname.startsWith("/admin/exercises")
                ? pick(lang, "Quản lý bài tập", "Задания и тесты")
                : pathname === "/admin/posts"
                  ? pick(lang, "Duyệt bài viết", "Модерация статей")
                  : pathname.startsWith("/admin/posts/")
                    ? pick(lang, "Chi tiết duyệt bài", "Проверка статьи")
                    : pathname.startsWith("/admin/feedback")
                      ? pick(lang, "Góp ý bạn đọc", "Отзывы и предложения")
                      : pathname === "/profile"
                        ? pick(lang, "Thông tin cá nhân", "Личный профиль")
                        : pathname === "/messages"
                          ? pick(lang, "Tin nhắn trực tuyến", "Сообщения")
                          : pathname === "/portal"
                            ? pick(lang, "Trang chính", "Главная")
                            : pathname === "/practice"
                              ? pick(lang, "Luyện tập", "Тренировка")
                              : pathname === "/library"
                                ? pick(lang, "Kho đề đã lưu", "Банк тестов")
                                : pathname === "/history"
                                  ? pick(lang, "Lịch sử làm bài", "История")
                                  : pathname.startsWith("/history/")
                                    ? pick(
                                        lang,
                                        "Xem lại bài",
                                        "Разбор попытки",
                                      )
                                    : pathname === "/guide"
                                      ? pick(
                                          lang,
                                          "Cách học hiệu quả",
                                          "Методика",
                                        )
                                      : pathname === "/exam"
                                        ? pick(lang, "Làm bài", "Задание")
                                        : pathname === "/result"
                                          ? pick(lang, "Kết quả", "Результаты")
                                          : pick(
                                              lang,
                                              "Quản trị",
                                              "Управление",
                                            );

  const displayName =
    profile?.fullName?.trim() ||
    user?.username ||
    pick(lang, "Học viên", "Ученик");
  const primaryRole = (user?.roles || []).find((r) => r.code !== "student");
  const roleBadgeText = user?.isAdmin
    ? "ADMIN"
    : primaryRole
      ? roleName(primaryRole, lang).toUpperCase()
      : user
        ? pick(lang, "HỌC VIÊN", "УЧЕНИК")
        : pick(lang, "KHÁCH", "ГОСТЬ");
  const hasAdminArea = user?.isAdmin || adminSections(user).length > 0;
  const workspaceBrandHref = hasAdminArea ? "/admin" : "/portal";
  const workspaceRootLabel = user?.isAdmin
    ? pick(lang, "Quản trị", "Управление")
    : hasAdminArea
      ? pick(lang, "Cổng công tác", "Портал")
      : pick(lang, "Không gian học tập", "Учебный портал");
  const isStudyRoute =
    !!user?.isAdmin &&
    !pathname.startsWith("/admin") &&
    pathname !== "/profile";

  return (
    <div className="admin-layout-root">
      {drawerOpen && (
        <div
          className="admin-drawer-backdrop"
          onClick={() => setDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`admin-sidebar${drawerOpen ? " open" : ""}`}
        aria-label={pick(
          lang,
          "Điều hướng quản trị",
          "Навигация администратора",
        )}
      >
        <div className="admin-sidebar-top">
          <Link
            className="admin-brand-link"
            href={workspaceBrandHref}
            aria-label={pick(lang, "Trang chủ quản trị Russo", "Russo Admin")}
          >
            <BrandLogo />
            <span className="admin-role-chip">{roleBadgeText}</span>
          </Link>
        </div>

        <div className="admin-sidebar-scroll">
          <Suspense fallback={null}>
            <AdminDynamicMenu
              modules={visibleModules}
              pendingCount={pendingCount}
              chatUnread={chat?.unread || 0}
              onNavigate={(url) => {
                setDrawerOpen(false);
                trainer.navigate(url);
              }}
              lang={lang}
            />
          </Suspense>
        </div>

        {(theme === "christmas" || theme === "tet") && (
          <div className="admin-sidebar-season" aria-hidden="true">
            <img
              src={
                theme === "christmas"
                  ? "/images/menu-christmas.png"
                  : "/images/menu-tet.png"
              }
              alt=""
              className="admin-sidebar-season-img"
            />
            <div className="admin-sidebar-season-text">
              <strong>
                {theme === "christmas"
                  ? pick(lang, "Giáng sinh an lành", "С Рождеством!")
                  : pick(lang, "Chúc mừng Năm mới", "С праздником Тет!")}
              </strong>
              <span>
                {theme === "christmas"
                  ? pick(lang, "Mùa đông nước Nga", "Зимнее настроение")
                  : pick(lang, "Sắc xuân rạng rỡ", "Весна и удача")}
              </span>
            </div>
          </div>
        )}

        <div className="admin-sidebar-bottom">
          <div className="admin-sidebar-account">
            <Link
              href="/profile"
              className="admin-sidebar-user"
              title={pick(lang, "Xem hồ sơ cá nhân", "Открыть профиль")}
            >
              <UserAvatarBadge profile={profile} user={user} size="sm" />
              <span className="admin-sidebar-user-meta">
                <strong>{displayName}</strong>
                <small>
                  {pick(lang, "Thông tin cá nhân", "Личный профиль")}
                </small>
              </span>
            </Link>
            <button
              type="button"
              className="admin-sidebar-logout"
              disabled={busy}
              onClick={logout}
              title={pick(lang, "Đăng xuất", "Выйти")}
              aria-label={pick(lang, "Đăng xuất", "Выйти")}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      <div className="admin-main-shell">
        <header className="admin-topbar">
          <div className="admin-topbar-left">
            <button
              type="button"
              className="admin-mobile-menu-btn"
              aria-label={pick(lang, "Mở menu quản trị", "Открыть меню")}
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen((prev) => !prev)}
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
              >
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>
            <div className="admin-breadcrumb">
              <span>{workspaceRootLabel}</span>
              <span aria-hidden="true">/</span>
              <strong>{pageTitle}</strong>
            </div>
          </div>
          <div className="admin-topbar-right">
            <LanguageSwitch compact />
            <ThemeSwitch compact />
            <UserMenu />
          </div>
        </header>

        <main className="admin-main-content" id="main" tabIndex={-1}>
          {isStudyRoute ? (
            <section className="admin-card admin-empty-state">
              <p>
                {pick(
                  lang,
                  "Đang chuyển về không gian quản trị…",
                  "Переходим в панель администратора…",
                )}
              </p>
            </section>
          ) : (
            children
          )}
        </main>
      </div>

      {securityOpen && (
        <AccountSecurityDialog onClose={() => setSecurityOpen(false)} />
      )}
    </div>
  );
}
