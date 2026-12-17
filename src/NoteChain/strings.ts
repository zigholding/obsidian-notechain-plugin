import { getLanguage } from 'obsidian';

export class Strings{
    language:string;
    constructor(){
        this.language = getLanguage() || 'en';
	}

    get cmd_mermaid_flowchart_link(){
        if(this.language=='zh'){
            return 'Mermaid链接卡片'
        }else{
            return 'Mermaid of linked notes';
        }
    }

    get cmd_mermaid_flowchart_folder(){
        if(this.language=='zh'){
            return 'Mermaid目录卡片'
        }else{
            return 'Mermaid of folder notes';
        }
    }

    get cmd_mermaid_flowchart_auto(){
        if(this.language=='zh'){
            return 'Mermaid卡片'
        }else{
            return 'Mermaid of notes';
        }
    }


    get cmd_file_open_with_system_app(){
        if(this.language=='zh'){
            return '文件 - 使用系统程序打开（仅桌面）'
        }else{
            return 'File - open with system app (desktop only)';
        }
    }

    get cmd_file_show_in_system_explorer(){
        if(this.language=='zh'){
            return '文件 - 在系统浏览的查看（仅桌面）'
        }else{
            return 'File - show in system explorer (desktop only)';
        }
    }

    get cmd_file_rename(){
        if(this.language=='zh'){
            return '文件 - 重命名文件'
        }else{
            return 'File - rename file';
        }
    }


    get cmd_longform2notechain(){
        if(this.language=='zh'){
            return '根据LongForm重置笔记链条'
        }else{
            return 'Reset note chain by longform';
        }
    }

    get cmd_longform4notechain(){
        if(this.language=='zh'){
            return '根据笔记链条，重置LongForm场景'
        }else{
            return "Reset longform scenes by note chain";
        }
    }

    get cmd_sort_file_explorer(){
        if(this.language=='zh'){
            return '根据笔记链排序'
        }else{
            return "Sort file explorer by note chain";
        }
    }

    get cmd_open_notes_smarter(){
        if(this.language=='zh'){
            return '智能打开文件'
        }else{
            return "Open note smarter";
        }
    }

    get cmd_open_note(){
        if(this.language=='zh'){
            return '打开文件'
        }else{
            return "Open note";
        }
    }

    get cmd_open_prev_note(){
        if(this.language=='zh'){
            return '打开前置笔记'
        }else{
            return "Open prev note";
        }
    }

    get chain_move_up_node(){
        if(this.language=='zh'){
            return '向前移动笔记节点'
        }else{
            return "Move node up";
        }
    }

    get chain_move_down_node(){
        if(this.language=='zh'){
            return '向后移动笔记节点'
        }else{
            return "Move node down";
        }
    }

    get cmd_open_next_note(){
        if(this.language=='zh'){
            return '打开后置笔记'
        }else{
            return "Open next note";
        }
    }

    get cmd_reveal_note(){
        if(this.language=='zh'){
            return '定位当前笔记'
        }else{
            return "Reveal current file in navigation";
        }
    }

    get cmd_open_and_reveal_note(){
        if(this.language=='zh'){
            return '打开并定位笔记'
        }else{
            return "Open and reveal note";
        }
    }

    get cmd_open_prev_note_of_right_leaf(){
        if(this.language=='zh'){
            return '右侧页面打开前置笔记'
        }else{
            return "Open prev note of right leaf";
        }
    }

    get cmd_open_next_note_of_right_leaf(){
        if(this.language=='zh'){
            return '右侧页面打开后置笔记'
        }else{
            return "Open next note of right leaf";
        }
    }

    get cmd_execute_template_modal(){
        if(this.language=='zh'){
            return '执行脚本笔记'
        }else{
            return "Execute Templater modal";
        }
    }

    get cmd_toogle_css_block_in_note(){
        if(this.language=='zh'){
            return '启用/关闭 css 代码块'
        }else{
            return "Toogle css block in note";
        }
    }
    
    get cmd_set_frontmatter(){
        if(this.language=='zh'){
            return '所选笔记设置属性'
        }else{
            return "Set frontmatter for selected notes";
        }
    }

    get cmd_pick_note_background_color(){
        if(this.language=='zh'){
            return '用颜色选择器设置笔记背景色字段'
        }else{
            return "Set background color field via color picker";
        }
    }

    get cmd_move_next_level(){
        if(this.language=='zh'){
            return '提高缩进层级'
        }else{
            return "Increase the indentation level";
        }
    }

    get cmd_move_none_level(){
        if(this.language=='zh'){
            return '删除缩进层级'
        }else{
            return "Remove the indentation level";
        }
    }

    get cmd_move_prev_level(){
        if(this.language=='zh'){
            return '降低缩进层级'
        }else{
            return "Decrease the indentation level";
        }
    }

    get cmd_open_note_in_modal(){
        if(this.language=='zh'){
            return '弹窗中打开笔记'
        }else{
            return "Open note in modal";
        }
    }

    get cmd_open_note_in_view(){
        if(this.language=='zh'){
            return '页面中打开笔记'
        }else{
            return "Open note in view";
        }
    }

    get cmd_open_oldbuddy(){
        if(this.language=='zh'){
            return '在 WebViewer 中打开 OldBuddy'
        }else{
            return "Open OldBuddy in Web Viewer";
        }
    }

    get cmd_open_oldbuddy_http_off(){
        if(this.language=='zh'){
            return '未开启 HTTP 本机服务，请在设置中启用'
        }else{
            return "HTTP localhost server is off; enable it in settings";
        }
    }

    get cmd_open_html_online(){
        if(this.language=='zh'){
            return '用 Online 打开'
        }else{
            return "Open in Online";
        }
    }

    get cmd_insert_command_id(){
        if(this.language=='zh'){
            return '插入命令ID'
        }else{
            return "Insert command id";
        }
    }

    get cmd_execut_current_note(){
        if(this.language=='zh'){
            return '执行当前笔记'
        }else{
            return "Execute current note";
        }
    }

    

    get filemenu_create_next_note(){
        if(this.language=='zh'){
            return '创建后置笔记'
        }else{
            return "Create next note";
        }
    }

    get filemenu_move_as_next_note(){
        if(this.language=='zh'){
            return '移动为后置笔记'
        }else{
            return "Move as next note";
        }
    }

    get filemenu_move_as_next_notes(){
        if(this.language=='zh'){
            return '移动为后置笔记（选中笔记）'
        }else{
            return "Move as next notes(selected)";
        }
    }

    get clear_inlinks(){
        if(this.language=='zh'){
            return '清理笔记入链'
        }else{
            return 'Clear inlinks of current file';
        }
    }

    get move_file_to_another_folder(){
        if(this.language=='zh'){
            return '移动当前文件'
        }else{
            return "Move current file to another folder";
        }
    }

    get replace_notes_with_regx(){
        if(this.language=='zh'){
            return '正则表达式替换笔记内容'
        }else{
            return "Replace by regex";
        }
    }

    get chain_insert_node(){
        if(this.language=='zh'){
            return '插入节点'
        }else{
            return "Insert node of chain";
        }
    }

    get chain_set_seq_note(){
        if(this.language=='zh'){
            return '重塑当前文件夹笔记链条'
        }else{
            return "Rebuild the chain of current folder";
        }
    }

    get sort_suggester_name_numeric(){
        if(this.language=='zh'){
            return '文件名数字 (1, 2, 10)'
        }else{
            return 'name (1, 2, 10)';
        }
    }

    get sort_suggester_name_numeric_rev(){
        if(this.language=='zh'){
            return '文件名数字 (10, 2, 1)'
        }else{
            return 'name (10, 2, 1)';
        }
    }

    get create_new_note(){
        if(this.language=='zh'){
            return '创建新笔记'
        }else{
            return "Create new note";
        }
    }

    get setting_tab_notechain(){
        if(this.language=='zh'){
            return '笔记链'
        }else{
            return "Note Chain";
        }
    }

    get setting_tab_webviewer_llm(){
        if(this.language=='zh'){
            return '网页 AI'
        }else{
            return "Web viewer AI";
        }
    }

    get setting_isSortFileExplorer(){
        if(this.language=='zh'){
            return '根据笔记链条排序目录'
        }else{
            return "Sort by chain in file explorer?";
        }
    }

    get setting_isFolderFirst(){
        if(this.language=='zh'){
            return '排序时目录时文件夹优先？'
        }else{
            return "Sort folder first in file explorer?";
        }
    }

    get setting_isdraged(){
        if(this.language=='zh'){
            return '拖动排序'
        }else{
            return "Sort files by drag & drop?";
        }
    }

    

    get setting_PrevChain(){
        if(this.language=='zh'){
            return '前置笔记数量？'
        }else{
            return "Number of prev notes to show?";
        }
    }

    get setting_NextChain(){
        if(this.language=='zh'){
            return '后置笔记数量？'
        }else{
            return "Number of next notes to show?";
        }
    }

    get setting_suggesterNotesMode(){
        if(this.language=='zh'){
            return `${this.chain_insert_node}：默认模式`
        }else{
            return `${this.chain_insert_node}:Default mode`
        }
    }

    get setting_auto_notechain(){
        if(this.language=='zh'){
            return '创建或移入文件夹时，将未入链笔记补入链条？（不重塑已有链）'
        }else{
            return "On create/move into a folder, link notes not yet in the chain? (does not reshape existing chains)";
        }
    }

    get setting_refreshDataView(){
        if(this.language=='zh'){
            return '打开文件时，刷新Dataview视图？'
        }else{
            return "Refresh dataview while open new file?";
        }
    }

    get setting_refreshTasks(){
        if(this.language=='zh'){
            return '打开文件时，刷新Tasks视图？'
        }else{
            return "Refresh tasks while open new file?";
        }
    }

    get setting_wordcout(){
        if(this.language=='zh'){
            return '统计每日字数'
        }else{
            return "Register daily word count?";
        }
    }
    
    get setting_avata(){
        if(this.language=='zh'){
            return '头像'
        }else{
            return "Avata";
        }
    }

    get setting_templater_tag(){
        if(this.language=='zh'){
            return '脚本笔记标签或目录'
        }else{
            return "Tags or folder of script note";
        }
    }

    get setting_httpServer_enabled(){
        if(this.language=='zh'){
            return '启用服务器'
        }else{
            return "Enable server";
        }
    }

    get setting_httpServer_enabled_desc(){
        if(this.language=='zh'){
            return '总开关；关闭后 HTTP/HTTPS 均不监听'
        }else{
            return "Master switch; disables both HTTP and HTTPS when off";
        }
    }

    get setting_httpServer_https_enabled(){
        if(this.language=='zh'){
            return 'HTTPS（手机 / 局域网）'
        }else{
            return "HTTPS (mobile / LAN)";
        }
    }

    get setting_httpServer_https_enabled_desc(){
        if(this.language=='zh'){
            return '自签证书；地址 https://IP:下方端口/oldbuddy'
        }else{
            return "Self-signed TLS; https://IP:port below/oldbuddy";
        }
    }

    get setting_httpServer_http_enabled(){
        if(this.language=='zh'){
            return 'HTTP 本机（Obsidian WebViewer）'
        }else{
            return "HTTP localhost (Obsidian WebViewer)";
        }
    }

    get setting_httpServer_http_enabled_desc(){
        if(this.language=='zh'){
            return '与 HTTPS 共用监听地址；HTTPS 开启时用端口+1，仅 HTTP 时用下方端口'
        }else{
            return "Shares listen host with HTTPS; port+1 if HTTPS also on, else port below";
        }
    }

    get setting_httpServer_need_one_protocol(){
        if(this.language=='zh'){
            return '至少开启 HTTP 或 HTTPS 之一'
        }else{
            return "Enable at least HTTP or HTTPS";
        }
    }

    get setting_httpServer_restart_failed(){
        if(this.language=='zh'){
            return '服务器重启失败'
        }else{
            return "Server restart failed";
        }
    }

    get setting_httpServer_host(){
        if(this.language=='zh'){
            return '监听地址'
        }else{
            return "Listen Host";
        }
    }

    get setting_httpServer_host_desc(){
        if(this.language=='zh'){
            return 'HTTP / HTTPS 共用；0.0.0.0 表示所有网卡，本机访问显示为 127.0.0.1'
        }else{
            return "Shared by HTTP and HTTPS; 0.0.0.0 = all interfaces, shown as 127.0.0.1 locally";
        }
    }

    get setting_httpServer_port(){
        if(this.language=='zh'){
            return 'HTTPS 端口'
        }else{
            return "HTTPS port";
        }
    }

    get setting_httpServer_port_desc(){
        if(this.language=='zh'){
            return '同时开 HTTP 时，本机 HTTP 端口为 HTTPS 端口 + 1'
        }else{
            return "When HTTP is also on, local HTTP uses HTTPS port + 1";
        }
    }
    

    get setting_wordcout_xfolder(){
        if(this.language=='zh'){
            return '跳过以下目录'
        }else{
            return "Ignore these folders";
        }
    }

    get setting_notice_while_modify_chain(){
        if(this.language=='zh'){
            return '修改笔记链时显示通知？'
        }else{
            return "Notice while modify note chain?";
        }
    }


    get setting_field_of_prevnote(){
        if(this.language=='zh'){
            return '前置笔记属性名'
        }else{
            return "Frontmatter of prev note";
        }
    }

    get setting_field_of_nextnote(){
        if(this.language=='zh'){
            return '后置笔记属性名'
        }else{
            return "Frontmatter of next note";
        }
    }

    get setting_field_of_display_text(){
        if(this.language=='zh'){
            return '文件列表显示文件名'
        }else{
            return "Display text for notes in file-explorer?";
        }
    }

    get setting_confluence_tab_format(){
        if(this.language=='zh'){
            return '使用Confluence缩进格式'
        }else{
            return "Use confluence indentation format";
        }
    }

    get setting_field_of_background_color(){
        if(this.language=='zh'){
            return '文件列表元素风格'
        }else{
            return "File-item style for notes in file-explorer?";
        }
    }

    get setting_modal_default_size(){
        if(this.language=='zh'){
            return '电脑端 Modal 默认宽高'
        }else{
            return "Default modal size (desktop)";
        }
    }

    get setting_modal_default_size_desc(){
        if(this.language=='zh'){
            return '宽 × 高（像素）。笔记 frontmatter 的 notechain.modal_size 优先'
        }else{
            return "Width × height in px. Frontmatter notechain.modal_size overrides this.";
        }
    }

    get setting_modal_default_size_mobile(){
        if(this.language=='zh'){
            return '手机端 Modal 默认宽高'
        }else{
            return "Default modal size (mobile)";
        }
    }

    get setting_modal_default_size_mobile_desc(){
        if(this.language=='zh'){
            return '宽 × 高（像素）。填 0 则使用 92vw × 85dvh'
        }else{
            return "Width × height in px. Use 0 for 92vw × 85dvh.";
        }
    }


    get item_insert_suggester(){
        if(this.language=='zh'){
            return '插入模式（相对于锚点）'
        }else{
            return "Insert mode(relate to anchor).";
        }
    }

    get item_insert_node_after(){
        if(this.language=='zh'){
            return '后置笔记'
        }else{
            return "Next note";
        }
    }

    get item_insert_node_before(){
        if(this.language=='zh'){
            return '前置笔记'
        }else{
            return "Prev note";
        }
    }

    get item_insert_node_as_head(){
        if(this.language=='zh'){
            return '链头'
        }else{
            return "Head of chain";
        }
    }

    get item_insert_node_as_tail(){
        if(this.language=='zh'){
            return '链尾'
        }else{
            return "Tail of thain";
        }
    }

    get item_insert_folder_after(){
        if(this.language=='zh'){
            return '文件夹后置'
        }else{
            return "Folder as next";
        }
    }

    get item_get_brothers(){
        if(this.language=='zh'){
            return '同级笔记'
        }else{
            return "Notes in same folder";
        }
    }

    get item_same_folder(){
        if(this.language=='zh'){
            return '同级笔记+子目录'
        }else{
            return "Notes in same folder(recursive)";
        }
    }

    get item_inlinks_outlinks(){
        if(this.language=='zh'){
            return '出链+入链'
        }else{
            return "outLinks + inLinks";
        }
    }

    get item_inlins(){
        if(this.language=='zh'){
            return '入链'
        }else{
            return "inlinks";
        }
    }

    get item_outlinks(){
        if(this.language=='zh'){
            return '出链'
        }else{
            return "outlinks";
        }
    }

    get item_all_noes(){
        if(this.language=='zh'){
            return '所有笔记'
        }else{
            return "All notes";
        }
    }

    get item_recent(){
        if(this.language=='zh'){
            return '近期笔记'
        }else{
            return "Recent";
        }
    }

    get item_uncle_notes(){
        if(this.language=='zh'){
            return '上级笔记'
        }else{
            return "Notes in grandpa folder";
        }
    }

    get item_notechain(){
        if(this.language=='zh'){
            return '笔记链条'
        }else{
            return "Note chain";
        }
    }

    get item_currentnote(){
        if(this.language=='zh'){
            return '当前笔记'
        }else{
            return "Current note";
        }
    }

    get item_chain_insert_node_after():string{
        if(this.language=='zh'){
            return '添加后置笔记'
        }else{
            return "Create next note";
        }
    }

    get item_chain_insert_node_as_tail():string{
        if(this.language=='zh'){
            return '链尾添加笔记'
        }else{
            return "Create tail note";
        }
    }

    get item_chain_insert_node_before():string{
        if(this.language=='zh'){
            return '添加前置笔记'
        }else{
            return "Create prev note";
        }
    }

    get item_chain_insert_node_as_head():string{
        if(this.language=='zh'){
            return '链头添加笔记'
        }else{
            return "Create head note";
        }
    }

    get item_item_chain_insert_null():string{
        if(this.language=='zh'){
            return '无链接'
        }else{
            return "Create note not in chain";
        }
    }

    get prompt_notename():string{
        if(this.language=='zh'){
            return '输入笔记名'
        }else{
            return "Input note name";
        }
    }

}


export let strings = new Strings();